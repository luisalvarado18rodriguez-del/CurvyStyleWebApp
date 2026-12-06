import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Renders fixed buttons/bars straight into <body>. Inside the page they can end
// up positioned against an animated (transformed) container instead of the
// screen, which drops them into the middle of the page.
export const Floating = ({ children }: { children: ReactNode }) => createPortal(children, document.body);
