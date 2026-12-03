"use client";

import { ImageIcon, Pencil, Plus, RotateCw } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { AVATAR_SIZE } from "@/utils/avatar";

const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];
const accept = acceptedTypes.join(",");
type ImageKind = "photo" | "banner";
type CropSettings = { rotation: number; area: Area };
type EditingImage = { file: File; url: string; settings?: CropSettings };

function getRadianAngle(degrees: number) {
  return degrees * Math.PI / 180;
}

function rotateSize(width: number, height: number, rotation: number) {
  const radians = getRadianAngle(rotation);
  const cosine = Math.abs(Math.cos(radians));
  const sine = Math.abs(Math.sin(radians));
  return { width: cosine * width + sine * height, height: sine * width + cosine * height };
}

async function getCroppedImg(image: HTMLImageElement, pixelCrop: Area, rotation: number, kind: ImageKind) {
  const croppedCanvas = document.createElement("canvas");
  croppedCanvas.width = kind === "photo" ? AVATAR_SIZE : 900;
  croppedCanvas.height = kind === "photo" ? AVATAR_SIZE : 300;
  const context = croppedCanvas.getContext("2d");
  if (!context || pixelCrop.width <= 0 || pixelCrop.height <= 0) return null;

  let source: CanvasImageSource = image;
  let sourceRect = pixelCrop;
  if (rotation % 360 !== 0) {
    const { naturalWidth, naturalHeight } = image;
    const bounds = rotateSize(naturalWidth, naturalHeight, rotation);
    const scale = Math.min(croppedCanvas.width / pixelCrop.width, croppedCanvas.height / pixelCrop.height);
    // Rasterize only the selected part of the rotated image at the export size.
    const rotatedCanvas = document.createElement("canvas");
    rotatedCanvas.width = Math.ceil(pixelCrop.width * scale);
    rotatedCanvas.height = Math.ceil(pixelCrop.height * scale);
    const rotatedContext = rotatedCanvas.getContext("2d");
    if (!rotatedContext) return null;
    rotatedContext.scale(scale, scale);
    rotatedContext.translate(bounds.width / 2 - pixelCrop.x, bounds.height / 2 - pixelCrop.y);
    rotatedContext.rotate(getRadianAngle(rotation));
    rotatedContext.drawImage(image, -naturalWidth / 2, -naturalHeight / 2);
    source = rotatedCanvas;
    sourceRect = { x: 0, y: 0, width: pixelCrop.width * scale, height: pixelCrop.height * scale };
  }

  if (kind === "photo") {
    const radius = AVATAR_SIZE / 2;
    context.beginPath();
    context.arc(radius, radius, radius, 0, Math.PI * 2);
    context.clip();
  }
  context.drawImage(
    source, sourceRect.x, sourceRect.y, sourceRect.width, sourceRect.height,
    0, 0, croppedCanvas.width, croppedCanvas.height,
  );
  return new Promise<Blob | null>((resolve) => croppedCanvas.toBlob(resolve, "image/png"));
}

function CropDialog({ kind, editing, onChoose, onApply, onDismiss }: {
  kind: ImageKind;
  editing: EditingImage;
  onChoose: (file?: File) => void;
  onApply: (blob: Blob, settings: CropSettings) => void;
  onDismiss: () => void;
}) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const media = useRef<RefObject<HTMLImageElement> | null>(null);
  const [selection, setSelection] = useState<{ percentages: Area; pixels: Area } | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(editing.settings?.rotation ?? 0);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const isPhoto = kind === "photo";
  const ready = selection !== null;

  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.showModal();
    return () => {
      modal.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function dismiss() {
    dialog.current?.close();
    onDismiss();
  }

  async function applyCrop() {
    const image = media.current?.current;
    if (!image || !selection || applying) return;
    setApplying(true);
    try {
      const blob = await getCroppedImg(image, selection.pixels, rotation, kind);
      if (!blob) throw new Error("Couldn't crop this image.");
      dialog.current?.close();
      onApply(blob, { rotation, area: selection.percentages });
    } catch {
      setError("Couldn't crop this image.");
      setApplying(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!applying) dismiss();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[520px] overflow-y-auto rounded-2xl border border-control-border bg-control-dark p-4 text-left text-foreground shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:p-6"
    >
      <h2 id={title} className="mb-4 text-xl font-semibold">Edit {kind}</h2>
      <div className={`relative mx-auto w-full overflow-hidden rounded-xl bg-black/40 ${isPhoto ? "aspect-square max-w-[min(340px,50dvh)]" : "aspect-[3/1]"}`}>
        <Cropper
          image={editing.url}
          crop={crop}
          zoom={zoom}
          rotation={rotation}
          aspect={isPhoto ? 1 : 3}
          objectFit="cover"
          cropShape={isPhoto ? "round" : "rect"}
          showGrid={false}
          style={isPhoto ? undefined : { cropAreaStyle: { border: "none" } }}
          zoomWithScroll={false}
          initialCroppedAreaPercentages={editing.settings?.area}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onRotationChange={setRotation}
          setImageRef={(image) => { media.current = image; }}
          onCropComplete={(percentages, pixels) => {
            setSelection(pixels.width > 0 && pixels.height > 0 ? { percentages, pixels } : null);
          }}
          cropperProps={{ "aria-label": `Crop ${kind}` }}
          mediaProps={{ alt: `Crop preview for ${kind}`, onError: () => {
            setSelection(null);
            setError("Couldn't open this image.");
          } }}
        />
      </div>
      <div className="mt-3 flex items-center gap-3 text-foreground/70">
        <ImageIcon aria-hidden="true" className="size-5 shrink-0" />
        <input type="range" aria-label="Zoom" min={1} max={3} step={0.01} value={zoom} disabled={!ready || applying}
          onChange={(event) => setZoom(Number(event.currentTarget.value))} className="w-full cursor-pointer accent-white" />
        <button type="button" aria-label={`Rotate ${kind} clockwise`} disabled={!ready || applying}
          onClick={() => setRotation((angle) => (angle + 90) % 360)}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-white/10 disabled:opacity-50">
          <RotateCw className="size-5" />
        </button>
      </div>
      <input ref={input} type="file" accept={accept} hidden onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file && !acceptedTypes.includes(file.type)) setError("Choose a JPEG, PNG, or WebP image.");
        else onChoose(file);
      }} />
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        <button type="button" onClick={() => input.current?.click()} disabled={applying} className="cursor-pointer rounded-full px-3 py-2 hover:bg-white/10">Choose new</button>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={dismiss} disabled={applying} className="cursor-pointer rounded-full px-4 py-2 hover:bg-white/10">Cancel</button>
          <button type="button" onClick={applyCrop} disabled={!ready || applying} className="cursor-pointer rounded-full bg-control-light px-4 py-2 font-medium text-control-ink disabled:opacity-50">Apply</button>
        </div>
      </div>
    </dialog>
  );
}

export default function PictureUpload({ kind, disabled, onApply, overImage = false }: {
  kind: ImageKind;
  disabled: boolean;
  onApply?: (blob: Blob) => void;
  overImage?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<EditingImage | null>(null);
  const [applied, setApplied] = useState<{ file: File; url: string; settings: CropSettings } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const isPhoto = kind === "photo";
  const Icon = applied || overImage ? Pencil : Plus;
  const triggerSize = overImage
    ? "absolute inset-0 z-10 size-full"
    : isPhoto
      ? "absolute top-2 left-2 z-10 size-12 rounded-full bg-[#2100db] ring-1 ring-white/30 sm:top-3 sm:left-3 sm:size-20"
      : "relative block aspect-[3/1] max-h-[25dvh] w-full shrink-0 rounded-t-2xl";

  useEffect(() => {
    const url = editing?.url;
    if (url) return () => URL.revokeObjectURL(url);
  }, [editing]);

  useEffect(() => {
    const url = applied?.url;
    if (url) return () => URL.revokeObjectURL(url);
  }, [applied]);

  function selectFile(file?: File, settings?: CropSettings) {
    if (!file) return;
    if (!acceptedTypes.includes(file.type)) {
      setError("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    setError("");
    setEditing({ file, url: URL.createObjectURL(file), settings });
  }

  function finishEditing() {
    setEditing(null);
    trigger.current?.focus();
  }

  return (
    <>
      <input ref={input} type="file" accept={accept} hidden disabled={disabled}
        onChange={(event) => {
          selectFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }} />
      <button
        ref={trigger}
        type="button"
        aria-label={`${applied || overImage ? "Edit" : "Upload"} ${kind}`}
        disabled={disabled}
        onClick={() => {
          if (applied) selectFile(applied.file, applied.settings);
          else input.current?.click();
        }}
        onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled) selectFile(event.dataTransfer.files[0]);
        }}
        className={`group cursor-pointer overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 ${triggerSize} ${dragging ? "ring-2 ring-white" : ""}`}
      >
        {(!overImage || applied) && <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center bg-cover bg-center bg-no-repeat transition-[filter] group-hover:blur-sm group-focus-visible:blur-sm"
          style={isPhoto ? undefined : { backgroundImage: `url("${applied?.url ?? "/onboarding/profile/banner-base.svg"}")` }}>
          {isPhoto && (applied ? (
            <Image src={applied.url} alt="" fill unoptimized className="object-cover" />
          ) : (
            <>
              <Image src="/onboarding/profile/avatar-base.svg" alt="" fill />
              <Image src="/onboarding/profile/avatar-symbol.svg" alt="" width={114} height={126} className="relative h-auto w-[61.27%]" />
            </>
          ))}
          {!isPhoto && !applied && (
            <span className="absolute top-0 left-[47.5%] aspect-[312/344] w-[min(36.75%,27.56dvh)] -translate-x-1/2 bg-[url(/onboarding/profile/banner-symbol.svg)] bg-contain bg-no-repeat [mask-image:url(/onboarding/profile/banner-mask.svg)] [mask-size:100%_100%]" />
          )}
        </span>}
        <span aria-hidden="true" className={`pointer-events-none absolute grid place-items-center transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${overImage && !isPhoto ? "right-[3.75rem] top-3 size-10 rounded-full bg-black/65 [@media(hover:hover)]:opacity-70 sm:right-16" : "inset-0 [@media(hover:hover)]:opacity-0"} ${overImage && isPhoto ? "bg-black/35" : ""}`}>
          <Icon className="size-6 text-white" />
        </span>
      </button>
      {error && <p role="alert" className={`px-3 py-2 text-sm ${overImage ? "absolute inset-x-0 bottom-0 z-20 bg-black/80 text-red-300" : "text-red-400"}`}>{error}</p>}
      {editing && (
        <CropDialog key={editing.url} kind={kind} editing={editing} onChoose={selectFile}
          onDismiss={finishEditing}
          onApply={(blob, settings) => {
            setApplied({ file: editing.file, url: URL.createObjectURL(blob), settings });
            onApply?.(blob);
            finishEditing();
          }} />
      )}
    </>
  );
}
