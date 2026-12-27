import Konva from "konva";
import { buildVectorPdf } from "./vectorPdf";

export interface ExportOptions {
  format: "png" | "jpg" | "pdf";
  quality?: number; // 0.1 to 1 (for jpg)
  scale?: number; // 1x, 2x, 3x, 4x
  transparentBg?: boolean;
  filename?: string;
  /** Receives the file instead of the browser downloading it. */
  deliver?: (blob: Blob) => Promise<void>;
}

export async function exportCanvas(
  stage: Konva.Stage,
  options: ExportOptions
): Promise<string> {
  const {
    format = "png",
    quality = 0.95,
    scale = 1,
    transparentBg = false,
    filename = "poster-design",
    deliver,
  } = options;

  // Make sure all fonts and images are settled
  if (document.fonts) {
    await document.fonts.ready;
  }

  // Find background rect node or layer if transparent background is requested
  const bgNode = stage.findOne(".canvas-background-node");
  const origVisible = bgNode ? bgNode.visible() : true;

  if (transparentBg && format === "png" && bgNode) {
    bgNode.visible(false);
  }

  // Hide transformer handles during export
  const transformers = stage.find("Transformer");
  const origTransformersVisibility = transformers.map((t) => t.visible());
  transformers.forEach((t) => t.visible(false));

  try {
    if (format === "pdf") {
      // Text and shapes stay sharp at any zoom; see utils/vectorPdf.
      const pdf = await buildVectorPdf(stage);
      const pdfBlob = pdf.output("blob");
      if (deliver) {
        await deliver(pdfBlob);
        return pdf.output("datauristring");
      }
      const blobUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${filename}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      return pdf.output("datauristring");
    }

    // Generate high resolution data URL using pixelRatio
    const mimeType = format === "jpg" ? "image/jpeg" : "image/png";
    // JPG has no transparency: put white under a see-through background, or it turns black.
    let matte: Konva.Rect | undefined;
    const bgLayer = bgNode?.getParent();
    if (format === "jpg" && bgNode && bgLayer) {
      matte = new Konva.Rect({ ...bgNode.getClientRect({ relativeTo: bgLayer as Konva.Container }), fill: "#FFFFFF" });
      bgLayer.add(matte);
      matte.moveToBottom();
    }
    const dataUrl = stage.toDataURL({
      pixelRatio: scale,
      mimeType,
      quality: format === "jpg" ? quality : undefined,
    });
    matte?.destroy();

    if (deliver) {
      await deliver(await (await fetch(dataUrl)).blob());
      return dataUrl;
    }

    // For PNG or JPG: trigger browser file download
    const link = document.createElement("a");
    link.download = `${filename}.${format === "jpg" ? "jpg" : "png"}`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    return dataUrl;
  } finally {
    // Restore stage visibility
    if (bgNode) {
      bgNode.visible(origVisible);
    }
    transformers.forEach((t, i) => t.visible(origTransformersVisibility[i]));
  }
}
