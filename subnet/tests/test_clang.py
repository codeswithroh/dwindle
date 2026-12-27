import pytest

from dwindle.baseline import NotReproducible, describe
from dwindle.build_jobs import compiler_flags, without_comments
from dwindle.lexer import CPP, LexError, tokenize
from dwindle.verifier import verify
from pathlib import Path

DATA = Path(__file__).parent / "data"
TOOLCHAINS = ("clang 23.1.7", "clang 19.1.7", "clang 21.1.8", "clang 22.1.8")
SMALLER = """
template <int> struct A { struct I { typedef int U; }; };
template <int T> A<T>::I::U m; template int m<0>;
"""
OTHER_BUG = "template <class A> struct E { using A::e; void e() { e<>; } };"


def load(name):
    text = (DATA / f"{name}.cpp").read_text()
    return without_comments(text), compiler_flags(text, CPP)


@pytest.fixture(scope="module")
def job():
    return describe(*load("llvm-226886"), TOOLCHAINS)


def test_the_crash_is_named_by_the_compiler_function(job):
    assert job.crash.site == "clang::CodeGen::CodeGenTypes::ConvertTypeForMem"
    assert set(job.pattern) == {job.crash.site}


def test_smaller_program_with_the_same_crash_is_accepted(job):
    assert verify(SMALLER, job, job.start_tokens).accepted


def test_other_bug_is_rejected(job):
    assert verify(OTHER_BUG, job, 10_000).reason == "crashes somewhere else"


def test_healthy_program_is_rejected(job):
    assert verify("int main() {}", job, job.start_tokens).reason == "does not crash"


def test_program_without_a_crash_is_not_a_job():
    with pytest.raises(NotReproducible):
        describe("int main() {}", ("-std=c++23",), TOOLCHAINS)


@pytest.mark.parametrize("wrap", ['static_assert(false, "{}");', '[[deprecated("{}")]] void a(); void b() {{ a(); }}', "{}"])
def test_typed_stack_dump_is_not_a_crash(job, wrap):
    frames = [job.crash.site, *job.crash.queries]
    dump = "\\n".join(f"{index} libclang-cpp.so 0x0000000000000001 {name}() + 1" for index, name in enumerate(frames))
    assert not verify(wrap.format(dump), job, 10_000).accepted


@pytest.mark.parametrize("source", [
    '#include "/etc/passwd"', '%:include "/etc/passwd"', '??=include "/etc/passwd"', '_Pragma("clang __debug crash")', "int a;\n # define X",
])
def test_the_preprocessor_is_out_of_reach(source):
    with pytest.raises(LexError):
        tokenize(source, CPP)


def test_compiler_bomb_is_stopped(job):
    source = "template <int N> struct A : A<N - 1>, A<N - 2> {}; constexpr int f() { int i = 0; while (true) ++i; return i; } constexpr int x = f();"
    assert not verify(source, job, 10_000).accepted
