const canvas = document.querySelector<HTMLCanvasElement>("#view")!;
const fatal = document.querySelector<HTMLElement>("#fatal")!;
const loading = document.querySelector<HTMLElement>("#loading")!;
document.querySelector("#fatalretry")!.addEventListener("click", () => location.reload());
const show = (title: string, text: string) => {
  document.querySelector("#fataltitle")!.textContent = title;
  document.querySelector("#fataltext")!.textContent = text;
  fatal.hidden = false;
};
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  show("Grafiken tappades", "Ditt bygge är sparat. Ladda om för att fortsätta.");
});
if (
  canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  })
) {
  const slow = setTimeout(() => (loading.hidden = false), 500);
  try {
    const { startApp } = await import("./ui/app.ts");
    await startApp(canvas);
  } catch (error) {
    console.error(error);
    show("Något gick fel", "Spelet kunde inte laddas. Ditt bygge är sparat.");
  }
  clearTimeout(slow);
  loading.hidden = true;
} else {
  fatal.hidden = false;
}
export {};
