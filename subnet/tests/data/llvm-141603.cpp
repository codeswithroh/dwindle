//@ compile-flags: -std=c++20

// any concept will do the trick
template<class T> concept IsOption = sizeof(T) >= 0;

struct group_base
{
  // if 'IsOption' is changed to 'class' code compiles
  template<IsOption Opt, IsOption... Opts>
  group_base(Opt&& opt, Opts&&... opts)
  {
  }
};

template<class Record>
struct group : group_base
{
  using group_base::group_base;
};

template<IsOption Opt, IsOption... Opts>
group(Opt&& opt, Opts&&... opts) -> group<Opt>;

int main() {
    group{3};
}
