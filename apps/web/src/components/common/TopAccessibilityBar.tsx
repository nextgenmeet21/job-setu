
"use client";

import { useState, useEffect } from "react";
import { Accessibility, ChevronDown, Check } from "lucide-react";

export function TopAccessibilityBar() {
  const [fontSize, setFontSize] = useState<"sm" | "base" | "lg">("base");
  const [selectedLang, setSelectedLang] = useState("English");
  const [isLangOpen, setIsLangOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;

    if (fontSize === "sm") {
      root.style.fontSize = "15px";
    } else if (fontSize === "base") {
      root.style.fontSize = "16px";
    } else {
      root.style.fontSize = "17.5px";
    }
  }, [fontSize]);

  const handleFontSizeChange = (size: "sm" | "base" | "lg") => {
    setFontSize(size);
  };

  const languages = [
    { code: "en", label: "English" },
    { code: "hi", label: "हिन्दी (Hindi)" },
    { code: "gu", label: "ગુજરાતી (Gujarati)" },
    { code: "mr", label: "मराठी (Marathi)" },
    { code: "ta", label: "தமிழ் (Tamil)" },
  ];

  return (
    <div className="relative z-50 w-full border-b border-white/10 bg-[#102f57] text-white">
      <div className="mx-auto flex min-h-[42px] max-w-[1800px] items-center justify-between gap-4 px-5 py-2 sm:px-8 lg:px-12">

        {/* Left: Platform title */}
        <div className="flex items-center">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-[60] focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-[#102f57]"
          >
            Skip to main content
          </a>

          <span className="text-xs font-medium tracking-wide sm:text-sm">
            A Government IT Jobs Discovery Platform
          </span>
        </div>

        {/* Right: Accessibility and language */}
        <div className="flex shrink-0 items-center gap-3 text-xs sm:gap-4 sm:text-sm">

          {/* Accessibility */}
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Accessibility className="h-4 w-4 sm:h-5 sm:w-5" />

            <span className="hidden sm:inline">
              Accessibility
            </span>
          </div>

          <span className="h-5 w-px bg-white/30" />

          {/* Font size controls */}
          <div
            className="flex items-center gap-2 sm:gap-3"
            aria-label="Font size controls"
          >
            {(["sm", "base", "lg"] as const).map((size) => {
              const label = size === "sm" ? "A-" : size === "base" ? "A" : "A+";

              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => handleFontSizeChange(size)}
                  aria-label={
                    size === "sm"
                      ? "Decrease font size"
                      : size === "base"
                        ? "Default font size"
                        : "Increase font size"
                  }
                  aria-pressed={fontSize === size}
                  className={`font-medium transition-colors hover:text-orange-300 ${
                    fontSize === size
                      ? "text-white"
                      : "text-slate-300"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <span className="h-5 w-px bg-white/30" />

          {/* Language selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsLangOpen(!isLangOpen)}
              className="flex items-center gap-1.5 whitespace-nowrap py-1 text-white transition-colors hover:text-orange-300"
              aria-expanded={isLangOpen}
              aria-haspopup="true"
            >
              <span>{selectedLang}</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {isLangOpen && (
              <div
                className="absolute right-0 top-full mt-2 w-44 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 text-slate-800 shadow-xl"
                role="menu"
              >
                {languages.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSelectedLang(lang.label.split(" ")[0]);
                      setIsLangOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors hover:bg-slate-100"
                  >
                    <span>{lang.label}</span>

                    {selectedLang === lang.label.split(" ")[0] && (
                      <Check className="h-4 w-4 text-green-600" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
