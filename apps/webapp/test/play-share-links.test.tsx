import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShareLinks } from "../components/play/ShareLinks";

// The share row shares inside the press: a browser drops the user gesture when the link is made after it (the first press then shared nothing).

const payload = { text: "بیا مشاعره کنیم · https://yebeyt.com/g/M4R9", url: "https://yebeyt.com/g/M4R9" };

afterEach(() => void vi.restoreAllMocks());

describe("the share row (ShareLinks)", () => {
  it("copies and opens the messengers in the very press, with the payload it was given", () => {
    const writeText = vi.fn(async () => {});
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<ShareLinks payload={payload} />);
    fireEvent.click(screen.getByTestId("copy-link"));
    expect(writeText).toHaveBeenCalledWith(payload.url); // before any await: the call is made in the click
    fireEvent.click(screen.getByTestId("channel-whatsapp"));
    expect(open).toHaveBeenCalledOnce();
    expect(String(open.mock.calls[0]![0])).toContain("https://wa.me/?text=");
  });

  it("offers «لینک رو بساز» alone while there is no link, and once for a press", async () => {
    let release!: () => void;
    const make = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
    render(<ShareLinks payload={undefined} make={make} />);
    expect(screen.queryByTestId("copy-link")).toBeNull();
    const button = screen.getByRole("button", { name: "لینک رو بساز" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(make).toHaveBeenCalledOnce();
    expect(button).toBeDisabled();
    release();
    await waitFor(() => expect(button).not.toBeDisabled());
  });

  it("does not touch the page when it was left before the link was made", async () => {
    let release!: () => void;
    const make = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(<ShareLinks payload={undefined} make={make} />);
    fireEvent.click(screen.getByRole("button", { name: "لینک رو بساز" }));
    unmount();
    release();
    await Promise.resolve();
    expect(errors).not.toHaveBeenCalled();
  });

  it("has the buttons disabled while a link that is being made elsewhere is not there (no «make»)", () => {
    render(<ShareLinks payload={undefined} />);
    expect(screen.getByTestId("copy-link")).toBeDisabled();
    expect(screen.getByTestId("channel-sms")).toBeDisabled();
  });
});
