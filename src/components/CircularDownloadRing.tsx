import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

interface Props {
  size: number;
  progress: number; // 0..1
  active: boolean;
  color: string;
  trackColor: string;
  children: React.ReactNode;
}

/**
 * Google Play Store-style circular download ring that wraps an AppIcon.
 * When active, shrinks the icon slightly and draws a crisp progress arc around it.
 */
export function CircularDownloadRing({
  size,
  progress,
  active,
  color,
  trackColor,
  children,
}: Props) {
  if (!active) {
    return <View style={{ width: size, height: size }}>{children}</View>;
  }

  const ringSize = size + 12;
  const strokeWidth = 3.5;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0.04, Math.min(1, progress || 0));
  const strokeDashoffset = circumference * (1 - clamped);

  return (
    <View
      style={[
        styles.wrap,
        {
          width: ringSize,
          height: ringSize,
        },
      ]}
    >
      <Svg
        width={ringSize}
        height={ringSize}
        style={StyleSheet.absoluteFill}
      >
        <Circle
          cx={ringSize / 2}
          cy={ringSize / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={ringSize / 2}
          cy={ringSize / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          rotation="-90"
          origin={`${ringSize / 2}, ${ringSize / 2}`}
        />
      </Svg>
      <View style={{ transform: [{ scale: 0.86 }] }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
});
