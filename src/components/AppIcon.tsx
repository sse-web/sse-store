import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";

interface Props {
  name: string;
  iconUrl?: string;
  accentColor?: string;
  size?: number;
}

export function AppIcon({
  name,
  iconUrl,
  accentColor = "#10b981",
  size = 54,
}: Props) {
  const radius = Math.round(size * 0.26);
  const initials = (name || "S").trim().slice(0, 2).toUpperCase();

  if (iconUrl && (iconUrl.startsWith("http") || iconUrl.startsWith("data:image/"))) {
    return (
      <Image
        source={{ uri: iconUrl }}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: "#1e293b",
        }}
        resizeMode="cover"
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: accentColor || "#10b981",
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
