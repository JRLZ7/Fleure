import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Telemetry, PHASE_LABELS, formatTime, isActive } from "../protocol";
import { Banner, Button, Card } from "../ui";
import { colors } from "../theme";
export type HomeProps = {
    name: string;
    connected: boolean;
    connecting: boolean;
    deviceName: string;
    therapy: Telemetry | null;
    therapyActive: boolean;
    starting: boolean;
    stopping: boolean;
    canStart: boolean;
    automationSupported: boolean;
    targetMmHg: number;
    durationSeconds: number;
    error: string;
    bpAlert: string;
    systolic: number | null;
    reasonText: string | null;
    onConnect: () => void;
    onDisconnect: () => void;
    onStart: (automated: boolean) => void;
    onStop: () => void;
    onEditPlan: () => void;
    onOpenProfile: () => void;
};
export function HomeScreen(p: HomeProps) {
    const [automatic, setAutomatic] = useState(false);
    const t = p.connected ? p.therapy : null, active = isActive(t) || p.starting;
    const automated = automatic && p.automationSupported;
    const countdown = t && (active || t.timerStarted) ? t.remainingSeconds : p.durationSeconds;
    return <View style={st.stack}>
  <View style={st.header}><Text accessibilityRole="header" style={st.title}>Home</Text><Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={p.onOpenProfile}><Ionicons name="person-circle-outline" size={30} color={colors.inkMuted}/></Pressable></View>
  {!!p.error && <Banner tone="danger" icon="alert-circle" text={p.error}/>}
  {!!p.bpAlert && <Banner tone="danger" icon="alert-circle" text={p.bpAlert}/>}
  <View style={st.device}><View style={st.grow}><Text style={st.deviceTitle}>{p.connected ? 'Connected' : p.connecting ? 'Connecting…' : 'Device disconnected'}</Text></View><Button title={p.connected ? 'Disconnect' : 'Connect'} variant="secondary" style={st.connect} loading={p.connecting} disabled={p.connected && (active || p.stopping)} onPress={p.connected ? p.onDisconnect : p.onConnect}/></View>
  {p.connected && <Card style={st.live}>
   <View style={st.pressureRow}><Text style={st.pressure}>{t?.pressureMmHg != null ? t.pressureMmHg.toFixed(1) : '—'}</Text><Text style={st.unit}>mmHg</Text></View>
   <Text accessibilityLiveRegion="polite" style={st.phase}>{t ? PHASE_LABELS[t.phase] : 'Reading device…'}</Text>
   {(active || t?.phase === 'completed') && <View style={st.timing}><Text style={st.time}>{formatTime(countdown)}</Text><Text style={st.muted}>Target {t?.targetMmHg ?? p.targetMmHg} mmHg</Text></View>}
   {t?.phase === 'fault' && !!p.reasonText && <Text accessibilityRole="alert" style={st.fault}>{p.reasonText}</Text>}
   {!p.bpAlert && p.systolic !== null && <Text style={st.muted}>Estimated systolic {p.systolic} mmHg</Text>}
   {active ? <Button title={p.stopping ? 'Stopping…' : 'Stop'} variant="stop" disabled={p.stopping} onPress={p.onStop}/> : <>
    {p.automationSupported && <View accessibilityRole="radiogroup" style={st.mode}>{[false, true].map(mode => <Pressable key={String(mode)} accessibilityRole="radio" accessibilityState={{ checked: automated === mode }} onPress={() => setAutomatic(mode)} style={[st.modeOption, automated === mode && st.modeSelected]}><Text style={[st.modeText, automated === mode && st.modeTextSelected]}>{mode ? 'Automatic' : 'Manual'}</Text></Pressable>)}</View>}
    <Button title="Start" disabled={!p.canStart} onPress={() => p.onStart(automated)}/>
   </>}
  </Card>}
  <Pressable accessibilityRole="button" accessibilityLabel="Session settings" disabled={active || p.stopping} onPress={p.onEditPlan}><View style={st.settings}><View><Text style={st.settingsTitle}>Settings</Text><Text style={st.muted}>{automated ? 'Automatic pressure' : `${p.targetMmHg} mmHg`} · {formatTime(p.durationSeconds)}</Text></View><Ionicons name={active ? 'lock-closed-outline' : 'options-outline'} size={19} color={colors.inkMuted}/></View></Pressable>
 </View>;
}
const st = StyleSheet.create({
    stack: { gap: 20 }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 }, title: { fontSize: 28, fontWeight: '600', color: colors.ink, letterSpacing: -.7 }, grow: { flex: 1 }, device: { flexDirection: 'row', alignItems: 'center', gap: 12 }, deviceTitle: { fontSize: 15, color: colors.inkMuted }, connect: { minHeight: 38, paddingVertical: 8, paddingHorizontal: 13, borderRadius: 10 }, live: { padding: 24, gap: 22, borderRadius: 20 }, pressureRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8, marginTop: 12 }, pressure: { fontSize: 68, fontWeight: '500', color: colors.ink, letterSpacing: -2, fontVariant: ['tabular-nums'] }, unit: { fontSize: 17, color: colors.inkMuted }, phase: { fontSize: 16, color: colors.inkMuted, textAlign: 'center' }, timing: { alignItems: 'center', gap: 5 }, time: { fontSize: 38, fontWeight: '500', fontVariant: ['tabular-nums'], color: colors.ink }, muted: { fontSize: 13, color: colors.inkMuted, lineHeight: 20 }, fault: { fontSize: 14, color: colors.danger, lineHeight: 21 }, settings: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 18, borderTopWidth: 1, borderTopColor: colors.border }, settingsTitle: { fontSize: 15, fontWeight: '500', color: colors.ink, marginBottom: 4 }, mode: { flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: 10, padding: 3 }, modeOption: { flex: 1, padding: 11, alignItems: 'center', borderRadius: 8 }, modeSelected: { backgroundColor: colors.surface }, modeText: { fontSize: 14, color: colors.inkMuted }, modeTextSelected: { color: colors.ink, fontWeight: '600' }
});
