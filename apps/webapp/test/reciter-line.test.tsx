import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReciterLine } from "../components/ui/ReciterLine";

describe("the reciter's credit (Ganjoor asks for it)", () => {
  it("says «با صدای» and the name, as a link when Ganjoor gives a page", () => {
    render(<ReciterLine name="فریدون فرح‌اندوز" url="https://ganjoor.net/artist/ff" />);
    expect(screen.getByTestId("reciter").textContent).toBe("با صدای فریدون فرح‌اندوز");
    expect(screen.getByRole("link").getAttribute("href")).toBe("https://ganjoor.net/artist/ff");
  });

  it("is only the name without a page, and never links a page that is not https", () => {
    const { rerender } = render(<ReciterLine name="امیرحسین شهپروصال" />);
    expect(screen.queryByRole("link")).toBeNull();
    rerender(<ReciterLine name="امیرحسین شهپروصال" url="javascript:alert(1)" />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByTestId("reciter").textContent).toBe("با صدای امیرحسین شهپروصال");
  });

  it("draws nothing when Ganjoor gives no name", () => {
    const { container } = render(<ReciterLine name="" />);
    expect(container.textContent).toBe("");
  });
});
