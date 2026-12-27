from dataclasses import dataclass
import time

import bittensor as bt
from bittensor import timelock
from bittensor.intents import BurnedRegister, SetChannelCommitment, SetHyperparameter, SetWeights

CHANNELS = 4
CONFIGURE_ATTEMPTS = 60
PROTECTED_WINDOW = "protected weights window"


@dataclass(frozen=True)
class Reveal:
    hotkey: str
    committed_at: int
    payload: bytes


def _bytes(text):
    return bytes.fromhex(text[2:]) if text.startswith("0x") else text.encode()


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

    async def uids(self):
        graph = await self.client.subnets.metagraph(self.netuid)
        return {neuron.hotkey: neuron.uid for neuron in graph.neurons}

    async def seal(self, wallet, channel, payload, open_block):
        seconds = (open_block - await self.block()) * await self.client.block_time()
        intent = SetChannelCommitment(
            netuid=self.netuid, channel=channel, data=payload.hex(), encoding="hex",
            reveal_round=timelock.round_at(time.time() + max(seconds, timelock.QUICKNET_PERIOD * 2)),
        )
        (await self.client.execute(intent, wallet)).raise_for_failure()

    async def sealed_blocks(self, hotkeys, block):
        found = {}
        for hotkey in hotkeys:
            for channel in range(CHANNELS):
                record = await self._read(hotkey, channel, block)
                if record and record.block:
                    found[hotkey, channel] = record.block
        return found

    async def reveals(self, sealed):
        opened = []
        for (hotkey, channel), committed_at in sealed.items():
            record = await self._read(hotkey, channel)
            fresh = [entry for entry in (record.revealed if record else []) if entry["block"] >= committed_at]
            if fresh:
                opened.append(Reveal(hotkey, committed_at, _bytes(fresh[-1]["data"])))
        return opened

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

    async def _read(self, hotkey, channel, block=None):
        return await self.client.identity.channel_commitment(
            self.netuid, channel=channel, hotkey_ss58=hotkey, block=block,
        )


