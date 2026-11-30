import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PeopleStart } from "../components/friends/PeopleStart";
import { SuggestionCard } from "../components/friends/SuggestionCard";
import type { SuggestionEntry } from "../lib/friends/suggestions";

const entry = (username: string, why: "taste" | "league" | "friends", following = false): SuggestionEntry => ({ person: { username, displayName: username === "negar" ? "نگار" : null, avatar: null, why }, following });

describe("a person of the feed's carousel", () => {
  it("shows the name, why, and «دنبال کن»; the button follows, and a followed person has «دنبالش می‌کنی» that stops it", () => {
    const follow = vi.fn();
    const { rerender } = render(<SuggestionCard entry={entry("negar", "taste")} busy={false} follow={follow} />);
    expect(screen.getByTestId("suggestion-negar")).toHaveAttribute("href", "/u/negar");
    expect(screen.getByText("نگار")).toBeInTheDocument();
    expect(screen.getByText("شاعرهای محبوبتون یکیه")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "دنبال کن" }));
    rerender(<SuggestionCard entry={entry("negar", "taste", true)} busy={false} follow={follow} />);
    fireEvent.click(screen.getByRole("button", { name: "دنبالش می‌کنی" }));
    expect(follow.mock.calls).toEqual([[true], [false]]);
    rerender(<SuggestionCard entry={entry("negar", "taste")} busy follow={follow} />);
    expect(screen.getByTestId("suggestion-follow-negar")).toBeDisabled();
  });

  it("marks what shows a person as private to a feedback screenshot", () => {
    const { container } = render(<SuggestionCard entry={entry("negar", "taste")} busy={false} follow={() => {}} />);
    expect(container.querySelector("[data-feedback-private]")).not.toBeNull();
  });
});

describe("what «پیدا کردن دوست» shows while the field is empty (PeopleStart)", () => {
  it("lists the suggested people with why, a follow button for each, and the invite link row", () => {
    const follow = vi.fn();
    render(<PeopleStart entries={[entry("negar", "taste"), entry("raha", "league", true)]} pending={new Set(["raha"])} follow={follow} />);
    expect(screen.getByRole("heading", { name: "شاید بخوای دنبالشون کنی" })).toBeInTheDocument();
    expect(screen.getByText("توی لیگ تو هست")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("suggestion-follow-negar"));
    expect(follow).toHaveBeenCalledWith("negar", true);
    expect(screen.getByTestId("suggestion-follow-raha")).toBeDisabled();
    expect(screen.getByTestId("people-start-invite")).toHaveAttribute("href", "/me/invite");
  });

  it("has only the invite row when nobody is suggested (a guest, or nothing came)", () => {
    render(<PeopleStart entries={[]} pending={new Set()} follow={() => {}} />);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByTestId("people-start-invite")).toHaveTextContent("دوستت هنوز نیومده؟ لینک دعوت بفرست");
  });
});
