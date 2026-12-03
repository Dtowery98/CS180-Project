import "@testing-library/jest-dom";

jest.mock("lenis", () => {
  return jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    off: jest.fn(),
    destroy: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    raf: jest.fn(),
  }));
});