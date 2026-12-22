import React, { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { SvgUri, SvgXml } from "react-native-svg";

interface Props {
  name: string;
  icon?: string | null;
  iconSvg?: string | null;
  accent?: string;
  size?: number;
}

function isSvgUrl(uri: string): boolean {
  const lower = uri.toLowerCase();
  return lower.endsWith(".svg") || lower.includes(".svg?") || lower.startsWith("data:image/svg+xml");
}

function decodeSvgDataUri(uri: string): string | null {
  if (!uri.toLowerCase().startsWith("data:image/svg+xml")) return null;
  try {
    const commaIdx = uri.indexOf(",");
    if (commaIdx === -1) return null;
    const meta = uri.slice(0, commaIdx).toLowerCase();
    const payload = uri.slice(commaIdx + 1);
    if (meta.includes(";base64")) {
      // globalThis.atob is available in Hermes / RN 0.76
      if (typeof globalThis.atob === "function") {
        return globalThis.atob(payload);
      }
      return null;
    }
    return decodeURIComponent(payload);
  } catch {
    return null;
  }
}

function normalizeSvgXml(raw: string): string {
  let xml = raw.trim();
  // Ensure currentColor doesn't disappear on dark cards
  if (xml.includes("currentColor")) {
    xml = xml.replace(/currentColor/g, "#ffffff");
  }
  return xml;
}

export function AppIcon({
  name,
  icon,
  iconSvg,
  accent = "#10b981",
  size = 54,
}: Props) {
  const [imgError, setImgError] = useState(false);
  const [svgError, setSvgError] = useState(false);

  const radius = Math.round(size * 0.24);
  const initials = (name || "S").trim().slice(0, 2).toUpperCase();
  const cleanIcon = (icon || "").trim();
  const cleanSvg = (iconSvg || "").trim();

  // 1. Raster / Data URI / SVG URL icon
  if (
    !imgError &&
    cleanIcon &&
    (cleanIcon.startsWith("http") || cleanIcon.startsWith("data:image/"))
  ) {
    if (isSvgUrl(cleanIcon)) {
      const decoded = decodeSvgDataUri(cleanIcon);
      if (decoded && !svgError) {
        return (
          <View
            style={[
              styles.svgBox,
              {
                width: size,
                height: size,
                borderRadius: radius,
                backgroundColor: `${accent}22`,
                borderColor: `${accent}44`,
              },
            ]}
          >
            <SvgXml
              xml={normalizeSvgXml(decoded)}
              width={Math.round(size * 0.66)}
              height={Math.round(size * 0.66)}
              onError={() => setSvgError(true)}
            />
          </View>
        );
      }
      if (!svgError) {
        return (
          <View
            style={[
              styles.svgBox,
              {
                width: size,
                height: size,
                borderRadius: radius,
                backgroundColor: `${accent}22`,
                borderColor: `${accent}44`,
              },
            ]}
          >
            <SvgUri
              uri={cleanIcon}
              width={Math.round(size * 0.68)}
              height={Math.round(size * 0.68)}
              onError={() => setSvgError(true)}
            />
          </View>
        );
      }
    } else {
      return (
        <Image
          source={{ uri: cleanIcon }}
          onError={() => setImgError(true)}
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: "#161820",
          }}
          resizeMode="cover"
        />
      );
    }
  }

  // 2. Inline SVG markup (iconSvg from SSE Store website)
  if (!svgError && cleanSvg.startsWith("<svg")) {
    return (
      <View
        style={[
          styles.svgBox,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: accent || "#10b981",
            borderColor: "rgba(255,255,255,0.14)",
          },
        ]}
      >
        <SvgXml
          xml={normalizeSvgXml(cleanSvg)}
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          onError={() => setSvgError(true)}
        />
      </View>
    );
  }

  // 3. Styled Accent Fallback
  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: accent || "#10b981",
        },
      ]}
    >
      <Text style={[styles.initials, { fontSize: Math.round(size * 0.36) }]}>
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  svgBox: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    overflow: "hidden",
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    color: "#ffffff",
    fontWeight: "800",
    letterSpacing: 0.5,
  },
});
