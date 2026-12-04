#pragma once
#include <math.h>

namespace fleure {
// User-supplied bench reference pairs: nominal sensor mmHg -> gauge mmHg.
// Specific to this assembly; these are not manufacturer calibration constants.
// Do not extrapolate beyond the highest measured point.
inline float calibratedPressureMmHg(float sensorMmHg) {
  if (!isfinite(sensorMmHg) || sensorMmHg > 125.0f) return NAN;
  // Preserve the existing clamp of negative gauge-zero offsets.
  if (sensorMmHg <= 0.0f) return 0.0f;
  if (sensorMmHg <= 50.0f) return sensorMmHg * 1.5f;
  if (sensorMmHg <= 75.0f) return 75.0f + (sensorMmHg - 50.0f);
  if (sensorMmHg <= 100.0f) return 100.0f + (sensorMmHg - 75.0f) * 1.4f;
  return 135.0f + (sensorMmHg - 100.0f) * 2.0f;
}
} // namespace fleure
