import { expect, test } from "../../../src/fixtures";

type ManifestIcon = { src: string; sizes: string; type: string; purpose?: string };

/** Ancho y alto reales de un PNG, leídos de su cabecera IHDR. */
function pngSize(body: Buffer): { width: number; height: number } {
  return { width: body.readUInt32BE(16), height: body.readUInt32BE(20) };
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test.describe("PWA › Instalación (API)", () => {
  test("[PWA-INS-002] los íconos de la app son PNG reales del tamaño que declaran", async ({ request }) => {
    let icons: ManifestIcon[] = [];
    let linked: string[] = [];

    await test.step("1. Leer los íconos del manifest y los enlazados desde el login", async () => {
      const html = await (await request.get("/login")).text();
      const manifestHref = html.match(/<link rel="manifest" href="([^"]+)"/)?.[1];
      expect(manifestHref, "enlace al manifest").toBeTruthy();
      icons = (await (await request.get(manifestHref!)).json()).icons;
      linked = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]+)"/g)].map((m) => m[1]);
      expect(icons.length).toBeGreaterThan(0);
      expect(linked.length).toBeGreaterThan(0);
    });
    await test.step("2. Verificar: cada ícono del manifest es un PNG con las dimensiones de «sizes»", async () => {
      for (const icon of icons) {
        const response = await request.get(icon.src);
        expect(response.status(), icon.src).toBe(200);
        expect(response.headers()["content-type"], icon.src).toBe("image/png");
        const body = await response.body();
        expect(body.subarray(0, 8).equals(PNG_SIGNATURE), `${icon.src} es PNG`).toBe(true);
        const { width, height } = pngSize(body);
        expect(`${width}x${height}`, icon.src).toBe(icon.sizes);
      }
    });
    await test.step("3. Verificar: el favicon y el ícono de iOS también son PNG cuadrados", async () => {
      for (const href of linked) {
        const response = await request.get(href);
        expect(response.status(), href).toBe(200);
        const body = await response.body();
        expect(body.subarray(0, 8).equals(PNG_SIGNATURE), `${href} es PNG`).toBe(true);
        const { width, height } = pngSize(body);
        expect(width, `${href} es cuadrado`).toBe(height);
      }
    });
  });
});
