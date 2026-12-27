import { Suspense, lazy, useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import { Nav } from "./components/Nav";
import { Skeleton } from "./components/Skeleton";
import { useSmoothScroll } from "./lib/motion";
import { Landing } from "./pages/Landing";

const Bench = lazy(() => import("./pages/Bench").then((module) => ({ default: module.Bench })));
const Rounds = lazy(() => import("./pages/Rounds").then((module) => ({ default: module.Rounds })));
const Send = lazy(() => import("./pages/Send").then((module) => ({ default: module.Send })));

export function App() {
  const [path] = useLocation();
  useSmoothScroll(path === "/");
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  return (
    <>
      <Nav />
      <Suspense fallback={<Skeleton />}>
        <Switch>
          <Route path="/" component={Landing} />
          <Route path="/bench/:id?">{(params) => <Bench key={params.id} id={params.id} />}</Route>
          <Route path="/rounds" component={Rounds} />
          <Route path="/send" component={Send} />
          <Route><Landing /></Route>
        </Switch>
      </Suspense>
    </>
  );
}
