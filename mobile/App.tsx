/**
 * Telco ABC super-app shell. Deliberately NOT instrumented with Dynatrace:
 * observability comes only from the RUM code snippet inside each WebView mini-app.
 */
import React, { useEffect, useState } from 'react';
import { BackHandler, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

const MINIAPP_BASE = 'https://miniapp.demo.example.com';
// Demo users. The mini-app decides who is VIP (miniapps/vip-gate.js: even last digit); labels here are display only.
const USERS = [
  { id: '081234567891', label: 'Regular' },
  { id: '081234567890', label: 'VIP' },
];
// Same SPA, two builds: /spa/ monitors everyone, /vip/ monitors VIP numbers only.
const BUILDS = [
  { id: 'spa', label: 'Semua user' },
  { id: 'vip', label: 'Hanya VIP' },
];

type MiniApp = { id: string; title: string; subtitle: string; icon: string; path: string };

const MINI_APPS: MiniApp[] = [
  { id: 'paket', title: 'Paket Data', subtitle: 'Beli kuota internet', icon: '📶', path: 'paket' },
  { id: 'topup', title: 'Isi Pulsa', subtitle: 'E-Wallet, VA, Kartu', icon: '💳', path: 'topup' },
  { id: 'tagihan', title: 'Pemakaian', subtitle: 'Kuota & pulsa bulan ini', icon: '📊', path: 'tagihan' },
  { id: 'diag', title: 'Cek x-dtc', subtitle: 'Diagnostik Dynatrace', icon: '🩺', path: 'diag' },
];

type Option = { id: string; label: string };

function Picker({ title, options, value, onChange }: { title: string; options: Option[]; value: string; onChange: (id: string) => void }) {
  return (
    <>
      <Text style={styles.section}>{title}</Text>
      <View style={styles.picker}>
        {options.map(o => (
          <Pressable
            key={o.id}
            style={[styles.option, o.id === value && styles.optionOn]}
            onPress={() => onChange(o.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: o.id === value }}>
            <Text style={[styles.optionText, o.id === value && styles.optionTextOn]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

type Choice = { user: string; build: string };

function Home({ choice, onChoice, onOpen }: { choice: Choice; onChoice: (c: Choice) => void; onOpen: (app: MiniApp) => void }) {
  return (
    <View style={styles.flex}>
      <View style={styles.hero}>
        <Text style={styles.brand}>Telco ABC</Text>
        <Text style={styles.heroSub}>Halo, {choice.user}</Text>
      </View>
      <Picker title="User" options={USERS} value={choice.user} onChange={user => onChoice({ ...choice, user })} />
      <Picker title="Dimonitor Dynatrace" options={BUILDS} value={choice.build} onChange={build => onChoice({ ...choice, build })} />
      <Text style={styles.section}>Mini Apps</Text>
      <View style={styles.grid}>
        {MINI_APPS.map(app => (
          <Pressable key={app.id} style={styles.tile} onPress={() => onOpen(app)} accessibilityRole="button">
            <Text style={styles.icon}>{app.icon}</Text>
            <Text style={styles.tileTitle}>{app.title}</Text>
            <Text style={styles.tileSub}>{app.subtitle}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.note}>Shell React Native tanpa instrumentasi. Mini app = React SPA (React.lazy) di WebView + Dynatrace RUM.</Text>
    </View>
  );
}

function MiniAppScreen({ app, choice, onClose }: { app: MiniApp; choice: Choice; onClose: () => void }) {
  return (
    <View style={styles.flex}>
      <View style={styles.bar}>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kembali">
          <Text style={styles.back}>‹ Kembali</Text>
        </Pressable>
        <Text style={styles.barTitle}>{app.title}</Text>
      </View>
      <WebView
        source={{ uri: `${MINIAPP_BASE}/${choice.build}/${app.path}?msisdn=${choice.user}` }}
        // RUM JS needs JS, DOM storage and cookies (dtCookie/rxVisitor) to build the session.
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        cacheEnabled={false}
        // Debug builds only: lets Safari Web Inspector / chrome://inspect attach to the WebView.
        webviewDebuggingEnabled={__DEV__}
        style={styles.flex}
      />
    </View>
  );
}

export default function App() {
  const [open, setOpen] = useState<MiniApp | null>(null);
  const [choice, setChoice] = useState<Choice>({ user: USERS[0].id, build: BUILDS[0].id });

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!open) return false;
      setOpen(null);
      return true;
    });
    return () => sub.remove();
  }, [open]);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={[styles.flex, styles.bg]} edges={['top', 'bottom']}>
        {open ? <MiniAppScreen app={open} choice={choice} onClose={() => setOpen(null)} /> : <Home choice={choice} onChoice={setChoice} onOpen={setOpen} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bg: { backgroundColor: '#f5f5f7' },
  hero: { backgroundColor: '#d7141a', padding: 20, paddingBottom: 28 },
  brand: { color: '#fff', fontSize: 26, fontWeight: '800' },
  heroSub: { color: '#ffe3e3', marginTop: 4 },
  section: { fontSize: 16, fontWeight: '700', margin: 16, marginBottom: 8, color: '#1d1d1f' },
  picker: { flexDirection: 'row', paddingHorizontal: 16, gap: 8 },
  option: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e6e6ea' },
  optionOn: { backgroundColor: '#1d1d1f', borderColor: '#1d1d1f' },
  optionText: { fontWeight: '600', color: '#1d1d1f' },
  optionTextOn: { color: '#fff' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10 },
  tile: { width: '46%', margin: '2%', backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e6e6ea' },
  icon: { fontSize: 28 },
  tileTitle: { fontWeight: '700', marginTop: 8, color: '#1d1d1f' },
  tileSub: { color: '#6b6b70', fontSize: 12, marginTop: 2 },
  note: { color: '#6b6b70', fontSize: 12, margin: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderColor: '#e6e6ea' },
  back: { color: '#d7141a', fontWeight: '600', fontSize: 16, marginRight: 16 },
  barTitle: { fontWeight: '700', fontSize: 16, color: '#1d1d1f' },
});
