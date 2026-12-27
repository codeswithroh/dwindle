//@ compile-flags: -std=c++23
template<typename A, typename B> struct check_derived_from { 
  static A a; 
  static constexpr B *p = &a;  
  int ar[p-p+1]; 
}; 
struct W {
  check_derived_from<W, int> cdf;
};
struct X : W
{
  check_derived_from<X, W> cdf;
};
struct A { };
struct B : A { };
struct C : B
{
  check_derived_from<C, B> cdf;
};
struct D : C
{
  check_derived_from<D, C> cdf;
};
struct E : D
{
  check_derived_from<E, D> cdf;
};
struct F : E
{
  check_derived_from<F, E> cdf}; 
struct Z : W
{
  check_derived_from<Z, W> cdf;
};
