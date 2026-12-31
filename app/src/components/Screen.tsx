import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, MAX_WIDTH } from '@/theme';
import { useAuth } from '@/context/AuthContext';
import { APP_EXTRA_LINKS, APP_LINKS, Header, PUBLIC_LINKS } from './Header';
import { Footer } from './Footer';
import { Sidebar } from './Sidebar';

/** Page shell: Header (topbar / hamburger), scrollable content, Footer, and animated mobile Sidebar. */
export function Screen({
  children,
  variant = 'app',
  contained = true,
}: {
  children: React.ReactNode;
  variant?: 'public' | 'app';
  contained?: boolean;
}) {
  const [menu, setMenu] = useState(false);
  const { signOut } = useAuth();
  const router = useRouter();
  const links = variant === 'app' ? APP_LINKS : PUBLIC_LINKS;
  const allLinks = variant === 'app' ? [...APP_LINKS, ...APP_EXTRA_LINKS] : PUBLIC_LINKS; // sidebar + footer

  const logout = async () => {
    await signOut();
    router.replace('/');
  };

  return (
    <View style={styles.root}>
      <Header links={links} onMenu={() => setMenu(true)} />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={contained ? styles.container : { flex: 1 }}>{children}</View>
        <Footer links={allLinks} />
      </ScrollView>
      <Sidebar open={menu} onClose={() => setMenu(false)} links={allLinks} onLogout={variant === 'app' ? logout : undefined} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  container: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 28, flex: 1 },
});
