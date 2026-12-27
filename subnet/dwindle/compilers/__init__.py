from . import clang, rustc

COMPILERS = (rustc, clang)


def compiler(toolchain):
    return clang if clang.handles(toolchain) else rustc
