import { fireEvent, render, screen } from "@testing-library/react";
import EditOverlay from "@/components/profilePage/editOverlay";

function photo(name = "me.png", type = "image/png") {
  return new File(["photo"], name, { type });
}

test("without a file picker it's a plain labeled button", () => {
  const onClick = jest.fn();
  render(<EditOverlay label="Edit your classes" onClick={onClick} rounded="rounded-3xl" />);

  const button = screen.getByRole("button", { name: "Edit your classes" });
  expect(button).toHaveClass("rounded-3xl");
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test("with onFileSelect it opens an image picker and passes the chosen file", () => {
  const onFileSelect = jest.fn();
  render(<EditOverlay label="Change banner" onFileSelect={onFileSelect} />);

  const picker = screen.getByLabelText("Change banner");
  expect(picker).toHaveAttribute("type", "file");
  expect(picker).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();

  const file = photo();
  fireEvent.change(picker, { target: { files: [file] } });
  expect(onFileSelect).toHaveBeenCalledWith(file);
});

test("cancelling the picker does nothing", () => {
  const onFileSelect = jest.fn();
  render(<EditOverlay label="Change banner" onFileSelect={onFileSelect} />);

  fireEvent.change(screen.getByLabelText("Change banner"), { target: { files: [] } });

  expect(onFileSelect).not.toHaveBeenCalled();
});

test("the same file can be picked twice in a row", () => {
  const onFileSelect = jest.fn();
  render(<EditOverlay label="Change profile photo" onFileSelect={onFileSelect} />);
  const picker = screen.getByLabelText<HTMLInputElement>("Change profile photo");
  const file = photo();

  fireEvent.change(picker, { target: { files: [file] } });
  expect(picker.value).toBe("");
  fireEvent.change(picker, { target: { files: [file] } });

  expect(onFileSelect).toHaveBeenCalledTimes(2);
});
