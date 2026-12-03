import { fireEvent, render, screen } from "@testing-library/react";
import ProfileModal from "@/components/profilePage/profileModal";

function openModal(props: Partial<Parameters<typeof ProfileModal>[0]> = {}) {
  const onClose = jest.fn();
  const result = render(
    <ProfileModal open onClose={onClose} title="Your connections" {...props}>
      <p>Modal body</p>
    </ProfileModal>,
  );
  return { onClose, ...result };
}

test("renders nothing while closed", () => {
  openModal({ open: false });

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByText("Modal body")).not.toBeInTheDocument();
});

test("shows the title, a Close button and the content when open", () => {
  openModal();

  const dialog = screen.getByRole("dialog", { name: "Your connections" });
  expect(dialog).toHaveAttribute("aria-modal", "true");
  expect(screen.getByRole("heading", { name: "Your connections" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  expect(screen.getByText("Modal body")).toBeInTheDocument();
});

test("without a title it shows only the content", () => {
  openModal({ title: undefined });

  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  expect(screen.getByText("Modal body")).toBeInTheDocument();
});

test("uses the width class it's given and drops the panel look when bare", () => {
  const { rerender, onClose } = openModal({ className: "max-w-6xl" });
  expect(screen.getByRole("dialog")).toHaveClass("max-w-6xl", "bg-background");

  rerender(<ProfileModal open onClose={onClose} bare><p>Modal body</p></ProfileModal>);
  expect(screen.getByRole("dialog")).not.toHaveClass("bg-background");
});

test("Close, Escape and the backdrop all close it", () => {
  const { onClose } = openModal();

  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.keyDown(window, { key: "Escape" });
  fireEvent.click(screen.getByRole("dialog").parentElement!);

  expect(onClose).toHaveBeenCalledTimes(3);
});

test("clicking inside or pressing other keys keeps it open", () => {
  const { onClose } = openModal();

  fireEvent.click(screen.getByText("Modal body"));
  fireEvent.click(screen.getByRole("dialog"));
  fireEvent.keyDown(window, { key: "Enter" });

  expect(onClose).not.toHaveBeenCalled();
});

test("Escape does nothing while closed", () => {
  const { onClose } = openModal({ open: false });

  fireEvent.keyDown(window, { key: "Escape" });

  expect(onClose).not.toHaveBeenCalled();
});

test("stops the page behind from scrolling until it closes", () => {
  document.body.style.overflow = "auto";
  const { rerender, onClose } = openModal();
  expect(document.body.style.overflow).toBe("hidden");

  rerender(<ProfileModal open={false} onClose={onClose}><p>Modal body</p></ProfileModal>);
  expect(document.body.style.overflow).toBe("auto");
});
