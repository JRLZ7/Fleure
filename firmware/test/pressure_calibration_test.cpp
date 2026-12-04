#include "../FleureBLE/PressureCalibration.h"
#include "../FleureBLE/TherapyController.h"
#include <assert.h>
#include <stdio.h>
using namespace fleure;
void near(float input, float expected) {
  assert(fabsf(calibratedPressureMmHg(input) - expected) < 0.001f);
}
int main() {
  near(0, 0); near(50, 75); near(75, 100); near(100, 135); near(125, 185);
  near(25, 37.5f); near(62.5f, 87.5f); near(87.5f, 117.5f); near(112.5f, 160);
  near(-0.1f, 0);
  float last = 0;
  for (int i = 0; i <= 1250; ++i) {
    const float p = calibratedPressureMmHg(i / 10.0f);
    assert(isfinite(p) && p >= last); last = p;
  }
  assert(!isfinite(calibratedPressureMmHg(125.01f)));
  assert(!isfinite(calibratedPressureMmHg(NAN)));
  assert(!isfinite(calibratedPressureMmHg(INFINITY)));
  assert(!isfinite(calibratedPressureMmHg(-INFINITY)));

  // Control uses corrected pressure: the pump stops at reference target 175,
  // even though the nominal sensor value is only 120.
  Controller c;
  c.sample(calibratedPressureMmHg(0), 0);
  assert(c.start(175, 120, 0) == Result::Accepted);
  assert(c.pump && c.ventClosed);
  c.sample(calibratedPressureMmHg(120), 20); c.tick(20);
  assert(c.pressure == 175 && !c.pump && c.ventClosed && c.timerStarted);
  // An out-of-range reading must fail open, never hold a clamped pressure.
  c.sample(calibratedPressureMmHg(126), 40);
  assert(c.phase == Phase::Fault && c.reason == Reason::Sensor);
  assert(!c.pressureValid && !c.pump && !c.ventClosed);
  puts("Pressure calibration and fail-open checks passed");
}
