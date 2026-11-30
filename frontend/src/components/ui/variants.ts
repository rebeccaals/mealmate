import { cva, type VariantProps } from 'class-variance-authority'

// Shared class recipes for the UI components. They live in their own file so
// other elements (e.g. a react-router <Link>) can look like a button or card:
//   <Link className={buttonVariants({ variant: 'primary' })} … />

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-bold transition-colors cursor-pointer ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ' +
    'disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        // Main action on a page: light blue with navy text
        primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
        // Everyday buttons on the dark background
        secondary: 'bg-secondary text-secondary-foreground hover:bg-white/20',
        // No background until hovered: back links, icon buttons in headers
        ghost: 'bg-transparent text-foreground hover:bg-accent',
        // Delete / empty actions: soft pink text, no red block
        destructive: 'bg-transparent text-destructive hover:bg-destructive/15',
      },
      size: {
        md: 'h-11 px-5 text-sm',
        lg: 'h-[3.25rem] px-6 text-base',
        // Square, for buttons that only have an icon. Always give them an aria-label
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
)
export type ButtonVariantProps = VariantProps<typeof buttonVariants>

export const cardVariants = cva('rounded-lg border border-border bg-card text-card-foreground', {
  variants: {
    // For cards that are links or buttons
    interactive: {
      true: 'block text-left transition-colors cursor-pointer hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      false: '',
    },
  },
  defaultVariants: { interactive: false },
})
export type CardVariantProps = VariantProps<typeof cardVariants>

// Text fields, selects and textareas share one look
export const fieldClass =
  'w-full border border-input bg-card text-foreground placeholder:text-muted-foreground ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'
