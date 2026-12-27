from . import clang, rustc


def compiler(toolchain):
    return clang if clang.handles(toolchain) else rustc
