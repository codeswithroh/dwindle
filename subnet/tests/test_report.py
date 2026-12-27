from dwindle.compilers import clang, rustc
from dwindle.report import programs_in, read

BODY = "Boom\r\n```c++\r\nint x;\r\n```\r\n$ clang++ -std=c++20 a.cpp\n```\nstruct A {};\n```\n```python\nprint()\n```\n"


def test_a_report_gives_up_its_programs_and_their_language_standard():
    found = programs_in(BODY, clang.REPOSITORY, "7")
    assert [(p.compiler, p.text, p.origin) for p in found] == [
        (clang, "//@ compile-flags: -std=c++20\nint x;\n", "llvm-7"),
        (clang, "//@ compile-flags: -std=c++20\nstruct A {};\n", "llvm-7"),
    ]


def test_untagged_code_in_an_unknown_repository_is_left_alone():
    assert [p.text for p in programs_in("```\nx\n```\n```rust\nfn a() {}\n```\n", "someone/else", "1")] == ["fn a() {}\n"]


def test_a_file_is_read_by_its_suffix(tmp_path):
    path = tmp_path / "boom.rs"
    path.write_text("fn main() {}")
    [program] = read(str(path))
    assert (program.compiler, program.origin) == (rustc, "boom")
