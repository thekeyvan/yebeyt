/** The two fonts every page draws first (the title and the text); the poem fonts load when a page needs them. */
export function FontPreloads() {
  return (
    <>
      {["Lalezar-Regular", "Vazirmatn"].map((name) => (
        <link key={name} rel="preload" href={`/fonts/${name}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
      ))}
    </>
  );
}
