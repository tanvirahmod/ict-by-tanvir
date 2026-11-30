import { useEffect } from "react";
import { navigate, usePathname } from "./lib/router";
import HomePage from "./pages/HomePage";
import BooleanLabPage from "./pages/BooleanLabPage";
import TwoComplementPage from "./pages/TwoComplementPage";
import NotFoundPage from "./pages/NotFoundPage";
import ExamPage from "./pages/ExamPage";
import HubPage from "./pages/HubPage";
import NumberSystemAdditionPage, { NumberSystemSubtractionPage } from "./pages/NumberSystemAdditionPage";

const META = {
  exam: {
    title: "ICT Logic Gate — Practice smart. Learn every step.",
    description: "Take a timed ICT quiz, review every answer, and see how you rank.",
  },
  hub: {
    title: "ICT Learning Tools — Tanvir",
    description: "Explore interactive tools for Boolean algebra, two’s complement, and ICT exam practice.",
  },
  portfolio: {
    title: "Tanvir — Web Developer",
    description:
      "Tanvir is a web developer crafting fast, accessible, and quietly beautiful digital experiences. Home of Boolean Lab, an exact Boolean algebra simplifier.",
  },
  lab: {
    title: "Boolean Lab — Tanvir",
    description:
      "Simplify any Boolean expression law by law, with a live math editor, a complete truth table, and a machine-verified minimum form.",
  },
  twoComplement: {
    title: "Two’s Complement Calculator — Tanvir",
    description:
      "Perform signed addition and subtraction with step-by-step two’s-complement conversion, binary addition, and overflow analysis.",
  },
  converter: {
    title: "Number System Converter — Tanvir",
    description:
      "Convert exact decimal, hexadecimal, octal, and binary values, including fractions.",
  },
  numberAddition: {
    title: "Number System Addition — Tanvir",
    description:
      "Add two or more numbers across binary, octal, decimal, and hexadecimal, including fractional values.",
  },
  numberSubtraction: {
    title: "Number System Subtraction — Tanvir",
    description:
      "Subtract numbers across binary, octal, decimal, and hexadecimal, including fractional values.",
  },
  missing: {
    title: "Page not found — Tanvir",
    description: "The page you were looking for does not exist.",
  },
} as const;

export default function App() {
  const pathname = usePathname();
  const meta =
    pathname === "/"
      ? META.portfolio
      : pathname === "/ict-apps"
        ? META.hub
      : pathname === "/boolean-lab"
        ? META.lab
        : pathname === "/twos-complement"
          ? META.twoComplement
            : pathname === "/converter"
              ? META.converter
              : pathname === "/number-addition"
                ? META.numberAddition
                : pathname === "/number-subtraction"
                  ? META.numberSubtraction
            : ["/test", "/result", "/leaderboard", "/admin", "/admin/login"].includes(pathname)
            ? META.exam
            : pathname === "/portfolio"
              ? META.portfolio
              : META.missing;

  useEffect(() => {
    if (pathname === "/portfolio") navigate("/");
  }, [pathname]);

  useEffect(() => {
    document.title = meta.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", meta.description);
  }, [meta]);

  if (pathname === "/" || pathname === "/portfolio") return <HomePage />;
  if (pathname === "/ict-apps") return <HubPage />;
  if (pathname === "/number-addition") return <NumberSystemAdditionPage />;
  if (pathname === "/number-subtraction") return <NumberSystemSubtractionPage />;
  if (["/test", "/result", "/leaderboard", "/admin", "/admin/login", "/converter"].includes(pathname)) return <ExamPage />;
  if (pathname === "/boolean-lab") return <BooleanLabPage />;
  if (pathname === "/twos-complement") return <TwoComplementPage />;
  return <NotFoundPage />;
}
