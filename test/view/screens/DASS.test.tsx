/**
 * @file Tests for the `DASS` screen, adult and adolescent versions.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";

import DASS from "src/view/screens/Questionnaires/DASS";

import TestWrapper from "test/utils/TestWrapper";

describe("DASS Component", () => {
  const mockHandler = jest.fn();

  beforeEach(() => {
    mockHandler.mockClear();
  });

  describe("Adult Version", () => {
    const adultProps = {
      trial_number: 1,
      display: "dass" as const,
      version: "adult" as const,
      handler: mockHandler,
    };

    it("renders the first page with DASS explanation", () => {
      render(
        <TestWrapper>
          <DASS {...adultProps} />
        </TestWrapper>
      );

      expect(screen.getByText("DASS-21 Questionnaire")).toBeInTheDocument();
      expect(screen.getByText(/The following questions ask about how you have been feeling/)).toBeInTheDocument();
      expect(screen.getByText("Continue")).toBeInTheDocument();
    });

    it("navigates to questions page after clicking continue", () => {
      render(
        <TestWrapper>
          <DASS {...adultProps} />
        </TestWrapper>
      );

      fireEvent.click(screen.getByText("Continue"));
      expect(screen.getByText("DASS-21 Questionnaire")).toBeInTheDocument();
      expect(screen.getByText("1. I found it hard to wind down")).toBeInTheDocument();
    });

    it("shows adult questions and allows responses", () => {
      render(
        <TestWrapper>
          <DASS {...adultProps} />
        </TestWrapper>
      );

      // Navigate to questions page
      fireEvent.click(screen.getByText("Continue"));

      // Check questions are displayed
      expect(screen.getByText("1. I found it hard to wind down")).toBeInTheDocument();

      // Continue button should be enabled initially
      expect(screen.getByText("Continue")).not.toBeDisabled();
    });
  });

  describe("Adolescent Version", () => {
    const adolescentProps = {
      trial_number: 1,
      display: "dass" as const,
      version: "adolescent" as const,
      handler: mockHandler,
    };

    it("renders adolescent questions", () => {
      render(
        <TestWrapper>
          <DASS {...adolescentProps} />
        </TestWrapper>
      );

      // Navigate to questions page
      fireEvent.click(screen.getByText("Continue"));

      // Check questions are displayed
      expect(screen.getByText("1. I got upset about little things")).toBeInTheDocument();
    });
  });
});
