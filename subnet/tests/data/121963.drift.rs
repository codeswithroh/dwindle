#![feature(generic_const_exprs)]
struct Channel<const usize>;
struct Dram<A, S = Channel<{}>> {
  b : Dram<A>
}
