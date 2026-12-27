from dataclasses import dataclass
import time

import bittensor as bt
import bittensor_core
from bittensor import timelock
from bittensor._generated import storage
from bittensor.intents import BurnedRegister, SetChannelCommitment, SetHyperparameter, SetWeights

CHANNELS = 4
CONFIGURE_ATTEMPTS = 60
PROTECTED_WINDOW = "protected weights window"


@dataclass(frozen=True)
class Sealed:
    hotkey: str
    committed_at: int
    ciphertext: bytes
    reveal_round: int


@dataclass(frozen=True)
class Reveal:
    hotkey: str
    committed_at: int
    payload: bytes | None


def _bytes(value):
    if isinstance(value, str):
        return bytes.fromhex(value.removeprefix("0x"))
    return bytes(value)


def _compact(length):
    if length < 1 << 6:
        return (length << 2).to_bytes(1, "little")
    if length < 1 << 14:
        return (length << 2 | 1).to_bytes(2, "little")
    return (length << 2 | 2).to_bytes(4, "little")


def _envelope(entry):
    return _compact(len(entry.ciphertext)) + entry.ciphertext + entry.reveal_round.to_bytes(8, "little")


def unlock(entry, signature):
    for envelope in (entry.ciphertext, _envelope(entry)):
        try:
            return bytes(bittensor_core.decrypt_with_signature(envelope, signature.hex()))
        except (ValueError, RuntimeError):
            continue
    return None


class Chain:
    def __init__(self, network, netuid):
        self.session = bt.Subtensor(network)
        self.client = None
        self.netuid = netuid

    async def __aenter__(self):
        self.client = await self.session.__aenter__()
        return self

    async def __aexit__(self, *details):
        await self.session.__aexit__(*details)

    async def block(self):
        return await self.client.block()

    async def wait(self, block):
        await self.client.wait_for_block(block)

    async def uids(self, block=None):
        graph = await self.client.subnets.metagraph(self.netuid, block=block)
        return {neuron.hotkey: neuron.uid for neuron in graph.neurons}

    async def seal(self, wallet, channel, payload, open_block):
        seconds = (open_block - await self.block()) * await self.client.block_time()
        intent = SetChannelCommitment(
            netuid=self.netuid, channel=channel, data=payload.hex(), encoding="hex",
            reveal_round=timelock.round_at(time.time() + max(seconds, timelock.QUICKNET_PERIOD * 2)),
        )
        (await self.client.execute(intent, wallet)).raise_for_failure()

    async def sealed(self, hotkeys, block):
        found = []
        for hotkey in hotkeys:
            for channel in range(CHANNELS):
                record = await self._read(hotkey, channel, block)
                for field in record.fields if record else []:
                    lock = field.get("TimelockEncrypted")
                    if lock:
                        found.append(Sealed(hotkey, record.block, _bytes(lock["encrypted"]), int(lock["reveal_round"])))
        return found

    async def reveals(self, sealed, block=None):
        signatures = {number: await self._signature(number, block) for number in {entry.reveal_round for entry in sealed}}
        return [
            Reveal(entry.hotkey, entry.committed_at, signature and unlock(entry, signature))
            for entry in sealed for signature in [signatures[entry.reveal_round]]
        ]

    async def _signature(self, number, block):
        pulse = await self.client.query(storage.Drand.Pulses, [number], block=block)
        return _bytes(pulse["signature"]) if pulse else None

    async def configure(self, wallet, settings):
        for name, value in settings.items():
            await self._configure_one(wallet, SetHyperparameter(netuid=self.netuid, name=name, value=value))

    async def _configure_one(self, wallet, intent):
        for _ in range(CONFIGURE_ATTEMPTS):
            result = await self._outcome(intent, wallet)
            if result is None:
                return
            if PROTECTED_WINDOW not in result:
                break
            await self.client.wait_for_block()
        raise bt.BittensorError(f"{intent.name}: {result}")

    async def _outcome(self, intent, wallet):
        try:
            (await self.client.execute(intent, wallet)).raise_for_failure()
        except bt.BittensorError as error:
            return str(error)

    async def register(self, wallet):
        (await self.client.execute(BurnedRegister(netuid=self.netuid), wallet)).raise_for_failure()

    async def set_weights(self, wallet, row):
        intent = SetWeights(netuid=self.netuid, weights=row, raw_u16=True)
        (await self.client.execute(intent, wallet)).raise_for_failure()

    async def weights_of(self, uid, block):
        return dict(await self.client.query(storage.SubtensorModule.Weights, [self.netuid, uid], block=block))

    async def _read(self, hotkey, channel, block=None):
        return await self.client.identity.channel_commitment(
            self.netuid, channel=channel, hotkey_ss58=hotkey, block=block,
        )
