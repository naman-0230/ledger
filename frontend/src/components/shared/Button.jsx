export default function Button({
  children,
  variant = "primary",
  size = "md",
  tone,
  fullWidth,
  className = "",
  ...rest
}) {
  const classes = [
    "btn",
    `btn-${variant}`,
    `btn-${size}`,
    tone ? `btn-tone-${tone}` : "",
    fullWidth ? "btn-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button className={classes} {...rest}>
      {children}
    </button>
  );
}