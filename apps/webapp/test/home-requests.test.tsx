import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HomeRequestsCard } from "../components/friends/HomeRequestsCard";
import { FriendsCenter } from "../lib/friends/center";
import { Store } from "../lib/reader/store";

const held: { services?: unknown } = {};
vi.mock("../components/account/useServices", () => ({ useServices: () => held.services }));
vi.mock("../components/account/AccountProvider", () => ({ useAccount: () => ({ require: (_feature: string, action: () => void) => action() }) }));

const request = (username: string, displayName: string) => ({ username, displayName, avatar: null, createdAt: "2026-12-02T08:00:00.000Z" });

function setUp(names: [string, string][]) {
  const center = new FriendsCenter({ user: undefined }, {
    unread: async () => ({ total: 0, friendRequests: names.length }),
    friendRequests: async (direction: string) => ({ items: direction === "incoming" ? names.map(([username, name]) => request(username, name)) : [], nextCursor: null }),
    friendAction: async () => ({ friendship: "friends" }),
  } as never);
  held.services = { session: new (class extends Store<{ status: string }> {})({ status: "in" }), friends: center };
  return center;
}

describe("the home's card of friend requests", () => {
  beforeEach(() => {
    held.services = undefined;
  });

  it("shows the first two, and «همه‌ی درخواست‌ها» to the requests screen when there are more", async () => {
    setUp([["aryan", "آرین"], ["bardia", "بردیا"], ["paria", "پریا"]]);
    render(<HomeRequestsCard />);
    expect(await screen.findByText("آرین می‌خواد دوستت باشه")).toBeInTheDocument();
    expect(screen.getByText("بردیا می‌خواد دوستت باشه")).toBeInTheDocument();
    expect(screen.queryByText("پریا می‌خواد دوستت باشه")).toBeNull();
    expect(screen.getByTestId("home-requests-all")).toHaveAttribute("href", "/messages/requests");
  });

  it("has no link when two fit, and nothing at all when nobody asked", async () => {
    setUp([["aryan", "آرین"], ["bardia", "بردیا"]]);
    const { unmount } = render(<HomeRequestsCard />);
    await screen.findByTestId("home-requests");
    expect(screen.queryByTestId("home-requests-all")).toBeNull();
    unmount();
    setUp([]);
    render(<HomeRequestsCard />);
    await waitFor(() => expect(screen.queryByTestId("home-requests")).toBeNull());
  });

  it("accepting from the card brings the next request up and tells my friends to read themselves again", async () => {
    const center = setUp([["aryan", "آرین"], ["bardia", "بردیا"], ["paria", "پریا"]]);
    render(<HomeRequestsCard />);
    fireEvent.click(await screen.findByTestId("home-accept-aryan"));
    expect(await screen.findByText("پریا می‌خواد دوستت باشه")).toBeInTheDocument();
    expect(screen.queryByText("آرین می‌خواد دوستت باشه")).toBeNull();
    expect(screen.queryByTestId("home-requests-all")).toBeNull();
    expect(center.snapshot().friendsRevision).toBe(1);
  });
});
