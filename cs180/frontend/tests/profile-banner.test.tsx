import { fireEvent, render, screen } from "@testing-library/react";
import ProfileBanner from "@/components/profilePage/profileBanner";

function renderBanner(props: Partial<Parameters<typeof ProfileBanner>[0]> = {}) {
  const handlers = { onBannerChange: jest.fn(), onAvatarChange: jest.fn(), onEditClick: jest.fn() };
  const result = render(
    <ProfileBanner banner="/my-banner.png" avatarUrl="/alex.png" name="Alex Smith" editing={false} {...handlers} {...props} />,
  );
  return { ...handlers, ...result };
}

test("shows your banner and photo", () => {
  const { container } = renderBanner();

  const portrait = container.querySelector('img[src="/alex.png"]')!;
  fireEvent.load(portrait);
  expect(screen.getByRole("img", { name: "Alex Smith" })).toBe(portrait);
  expect(container.querySelector("img[alt='']")).toHaveAttribute("src", "/my-banner.png");
});

test("falls back to the default cover and placeholder photo", () => {
  const { container } = renderBanner({ banner: null, avatarUrl: null });

  expect(screen.getByRole("img", { name: "Alex Smith" })).toHaveAttribute("src", "/Circular-visual-03.svg");
  expect(container.querySelector("img[alt='']")).toHaveAttribute("src", "/discovery/cover.png");
});

test("Edit profile starts edit mode", () => {
  const { onEditClick } = renderBanner();

  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));

  expect(onEditClick).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText("Change banner")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Change profile photo")).not.toBeInTheDocument();
});

test("edit mode swaps Edit profile for banner and photo pickers", () => {
  const { onBannerChange, onAvatarChange } = renderBanner({ editing: true });
  expect(screen.queryByRole("button", { name: "Edit profile" })).not.toBeInTheDocument();

  const banner = new File(["b"], "banner.png", { type: "image/png" });
  const avatar = new File(["a"], "avatar.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Change banner"), { target: { files: [banner] } });
  fireEvent.change(screen.getByLabelText("Change profile photo"), { target: { files: [avatar] } });

  expect(onBannerChange).toHaveBeenCalledWith(banner);
  expect(onAvatarChange).toHaveBeenCalledWith(avatar);
  expect(onBannerChange).toHaveBeenCalledTimes(1);
  expect(onAvatarChange).toHaveBeenCalledTimes(1);
});
