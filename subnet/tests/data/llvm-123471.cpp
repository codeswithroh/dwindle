//@ compile-flags: -std=c++20
template<typename Derived>
struct CRTPBase {
  auto& self() { return static_cast<Derived&>(*this); }
};

template<typename T = int>
struct Foo : CRTPBase<Foo<T>> {
  int x() const { return 5; }
 
  // illegal to call a non-static member fn "self" here, I think
  int callXByDefault(int val = self().x()) { return val; }

private:
  using CRTPBase<Foo<T>>::self;
};

int main() {
  return Foo{}.callXByDefault();
}
