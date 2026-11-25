// Shared timing and states for small surfaces and centered dialogs.
export const overlayPopupMotion =
  "scale-100 opacity-100 transition-[opacity,scale] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:scale-[0.96] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[ending-style]:duration-[140ms] motion-reduce:transition-none"

export const overlayBackdropMotion =
  "transition-opacity duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-[140ms] motion-reduce:transition-none"
