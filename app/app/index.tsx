import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Screen } from '@/components/Screen';
import { InteractiveImage } from '@/components/InteractiveImage';
import { Button, Card, T } from '@/components/ui';
import { SECTION_IMAGES } from '@/constants/images';
import { colors, fonts, gradients, MAX_WIDTH, radius } from '@/theme';
import { useResponsive } from '@/hooks/useResponsive';
import { useAuth } from '@/context/AuthContext';

type Icon = keyof typeof Ionicons.glyphMap;
type Item = { icon: Icon; title: string; text: string };

/* ------------------------------ Content ------------------------------ */
const STAGES = [
  { label: 'Normal', angle: 'HVA < 15°', color: colors.green },
  { label: 'Mild', angle: '15° – 20°', color: colors.cyan },
  { label: 'Moderate', angle: '20° – 40°', color: colors.amber },
  { label: 'Severe', angle: '> 40°', color: colors.red },
];

const PROBLEMS: Item[] = [
  {
    icon: 'time-outline',
    title: 'Manual assessment is slow and subjective',
    text: 'HV severity is traditionally graded by measuring angles on radiographs or by visual inspection, which is time-consuming and varies between examiners.',
  },
  {
    icon: 'people-outline',
    title: 'Limited access to specialists',
    text: 'Many patients — especially in rural or low-resource settings — lack timely access to podiatrists or orthopaedic surgeons, delaying diagnosis until the deformity is advanced.',
  },
  {
    icon: 'eye-off-outline',
    title: 'Early HV is often overlooked',
    text: 'Early-stage HV is frequently painless and ignored, yet early detection is when conservative care (footwear, exercises) is most effective at slowing progression.',
  },
];

const QUESTIONS = [
  'How can a deep-learning model be trained to accurately classify foot images into Normal, Early HV and Severe HV?',
  'What level of accuracy and confidence can a transfer-learning model (ResNet-50) achieve for automated HV classification?',
  'How can the trained model be deployed in an accessible cross-platform application for real-time screening by end users?',
];

const OBJECTIVES = [
  'To develop and train a convolutional neural network (ResNet-50) that classifies Hallux Valgus severity from foot images.',
  'To evaluate the model’s performance using accuracy, precision, recall, F1-score and confidence analysis.',
  'To deploy the model in a responsive web & mobile application with secure user accounts, detection history and BMI tracking.',
];

const SCOPE: Item[] = [
  { icon: 'images-outline', title: 'Dataset', text: 'Labelled foot images grouped into three classes — Normal, Early HV and Severe HV — preprocessed to 224×224 for the model.' },
  { icon: 'hardware-chip-outline', title: 'System boundary', text: 'Image-based classification with confidence scores. The system screens and tracks; it does not measure exact angles or replace clinical diagnosis.' },
  { icon: 'person-outline', title: 'Target users', text: 'Adults concerned about foot health, students and researchers, and clinicians who want a quick pre-screening tool.' },
];

const SIGNIFICANCE: Item[] = [
  { icon: 'medkit-outline', title: 'Clinical', text: 'Supports faster, consistent pre-screening and helps prioritise patients who need radiographic assessment.' },
  { icon: 'phone-portrait-outline', title: 'Practical', text: 'Anyone with a phone or browser can screen at home, increasing awareness and encouraging earlier consultation.' },
  { icon: 'analytics-outline', title: 'Research', text: 'Demonstrates the use of transfer learning for musculoskeletal image classification and provides a base for future work.' },
];

const SYMPTOMS = ['Bony bump at the base of the big toe', 'Pain or soreness when wearing shoes', 'Redness and swelling around the joint', 'Big toe drifting towards the second toe', 'Corns or calluses where toes overlap'];
const RISKS = ['Family history / genetics', 'Narrow, pointed or high-heeled shoes', 'Female sex and increasing age', 'Flat feet or loose ligaments', 'Inflammatory arthritis'];
const TIPS = ['Choose shoes with a wide toe box', 'Limit high heels to short periods', 'Do toe-spreading & stretching exercises', 'Use orthotic insoles if advised', 'Screen early and monitor changes'];

/* ------------------------------ Building blocks ------------------------------ */
function SectionHeader({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <Animated.View entering={FadeInDown.duration(600)} style={{ marginBottom: 22 }}>
      <T variant="small" style={styles.eyebrow}>{eyebrow}</T>
      <T variant="h2">{title}</T>
      {subtitle && <T style={{ marginTop: 6, maxWidth: 720 }}>{subtitle}</T>}
    </Animated.View>
  );
}

function Section({
  children,
  image,
  reverse,
  icon,
  tinted,
}: {
  children: React.ReactNode;
  image: string;
  reverse?: boolean;
  icon?: Icon;
  tinted?: boolean;
}) {
  const { isDesktop } = useResponsive();
  return (
    <View style={[styles.sectionOuter, tinted && { backgroundColor: '#EEF2FF' }]}>
      <View style={[styles.sectionInner, isDesktop && { flexDirection: reverse ? 'row-reverse' : 'row', alignItems: 'center', gap: 44 }]}>
        <View style={{ flex: isDesktop ? 1.25 : undefined }}>{children}</View>
        <View style={{ flex: isDesktop ? 1 : undefined, marginTop: isDesktop ? 0 : 22 }}>
          <InteractiveImage uri={image} height={isDesktop ? 360 : 230} icon={icon} />
        </View>
      </View>
    </View>
  );
}

function IconCard({ item, index, accent = colors.primary }: { item: Item; index: number; accent?: string }) {
  return (
    <Card delay={index * 120} style={{ flex: 1, minWidth: 240 }}>
      <View style={[styles.iconBubble, { backgroundColor: accent + '1A' }]}>
        <Ionicons name={item.icon} size={22} color={accent} />
      </View>
      <T variant="h3" style={{ marginBottom: 6 }}>{item.title}</T>
      <T>{item.text}</T>
    </Card>
  );
}

function NumberedList({ items, gradient }: { items: string[]; gradient: readonly [string, string, ...string[]] }) {
  return (
    <View style={{ gap: 14 }}>
      {items.map((q, i) => (
        <Card key={i} delay={i * 120} style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start', padding: 18 }}>
          <LinearGradient colors={gradient} style={styles.num}>
            <T variant="h3" color="#fff">{i + 1}</T>
          </LinearGradient>
          <T style={{ flex: 1, color: colors.text }}>{q}</T>
        </Card>
      ))}
    </View>
  );
}

function BulletCard({ title, icon, items, color, delay }: { title: string; icon: Icon; items: string[]; color: string; delay: number }) {
  return (
    <Card delay={delay} style={{ flex: 1, minWidth: 240 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <View style={[styles.iconBubble, { backgroundColor: color + '1A', marginBottom: 0 }]}>
          <Ionicons name={icon} size={20} color={color} />
        </View>
        <T variant="h3">{title}</T>
      </View>
      {items.map((s) => (
        <View key={s} style={{ flexDirection: 'row', gap: 8, marginBottom: 7 }}>
          <Ionicons name="checkmark-circle" size={17} color={color} style={{ marginTop: 3 }} />
          <T style={{ flex: 1 }}>{s}</T>
        </View>
      ))}
    </Card>
  );
}

/* ------------------------------ Page ------------------------------ */
export default function Landing() {
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const { session } = useAuth();

  // Floating hero image
  const float = useSharedValue(0);
  React.useEffect(() => {
    float.value = withRepeat(withSequence(withTiming(-10, { duration: 1800 }), withTiming(0, { duration: 1800 })), -1, true);
  }, []);
  const floatStyle = useAnimatedStyle(() => ({ transform: [{ translateY: float.value }] }));

  return (
    <Screen variant="public" contained={false}>
      {/* HERO */}
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={[styles.sectionInner, isDesktop && { flexDirection: 'row', alignItems: 'center', gap: 40 }]}>
          <View style={{ flex: isDesktop ? 1.2 : undefined }}>
            <Animated.View entering={FadeInDown.duration(700)} style={styles.pill}>
              <Ionicons name="sparkles" size={14} color={colors.cyan} />
              <T variant="small" color="#E0E7FF" style={{ fontFamily: fonts.medium, flexShrink: 1 }}>Early Detection of Hallux Valgus Deformity using Deep Learning</T>
            </Animated.View>
            <Animated.Text entering={FadeInDown.delay(150).duration(800)} style={[styles.heroTitle, !isDesktop && { fontSize: 34, lineHeight: 44 }]}>
              Welcome to{'\n'}
              <Text style={{ color: colors.cyan }}>ClickFoot</Text>
            </Animated.Text>
            <Animated.Text entering={FadeInDown.delay(250).duration(800)} style={styles.heroTagline}>
              Automated HV Detection — catch it early, in one click.
            </Animated.Text>
            <Animated.Text entering={FadeInDown.delay(350).duration(800)} style={styles.heroSub}>
              Upload or capture a photo of your foot and our deep-learning model detects early signs of Hallux
              Valgus (bunion) deformity in seconds — with a confidence score, Grad-CAM heatmap and saved history.
            </Animated.Text>
            <Animated.View entering={FadeInUp.delay(450).duration(800)} style={styles.heroBtns}>
              <Button
                title={session ? 'Open Dashboard' : 'Get Started'}
                variant="coral"
                icon="arrow-forward"
                onPress={() => router.push(session ? '/detect' : '/register')}
              />
              <Button title="Login" variant="light" icon="log-in-outline" onPress={() => router.push('/login')} />
            </Animated.View>
            <Animated.View entering={FadeInUp.delay(600).duration(800)} style={styles.stats}>
              {[
                ['3', 'Severity classes'],
                ['ResNet-50', 'Deep model'],
                ['< 5s', 'Per scan'],
              ].map(([v, l]) => (
                <View key={l}>
                  <T variant="h3" color="#fff">{v}</T>
                  <T variant="small" color="#C7D2FE">{l}</T>
                </View>
              ))}
            </Animated.View>
          </View>
          <Animated.View style={[{ flex: isDesktop ? 1 : undefined, marginTop: isDesktop ? 0 : 30 }, floatStyle]}>
            <InteractiveImage uri={SECTION_IMAGES.hero} height={isDesktop ? 420 : 260} icon="scan" style={styles.heroImg} />
          </Animated.View>
        </View>
      </LinearGradient>

      {/* 1. DEFINITION */}
      <Section image={SECTION_IMAGES.definition} icon="footsteps">
        <SectionHeader
          eyebrow="01 · Definition"
          title="What is Hallux Valgus?"
          subtitle="Hallux Valgus (HV), commonly called a bunion, is a progressive forefoot deformity in which the big toe (hallux) deviates towards the smaller toes while the first metatarsal bone drifts outward, forming a painful bony prominence at the first metatarsophalangeal (MTP) joint."
        />
        <T variant="h3" style={{ marginBottom: 10 }}>Stages by Hallux Valgus Angle (HVA)</T>
        <View style={styles.stageRow}>
          {STAGES.map((s, i) => (
            <Card key={s.label} delay={i * 100} style={[styles.stage, { borderTopColor: s.color }]}>
              <T variant="h3" color={s.color}>{s.label}</T>
              <T variant="small">{s.angle}</T>
            </Card>
          ))}
        </View>
      </Section>

      {/* 2. PROBLEM STATEMENTS */}
      <View style={[styles.sectionOuter, { backgroundColor: '#EEF2FF' }]}>
        <View style={styles.sectionInner}>
          <SectionHeader eyebrow="02 · Problem Statements" title="Why automate HV detection?" />
          <View style={{ marginBottom: 22 }}>
            <InteractiveImage uri={SECTION_IMAGES.problems} height={isDesktop ? 240 : 180} icon="alert-circle" />
          </View>
          <View style={styles.grid}>
            {PROBLEMS.map((p, i) => (
              <IconCard key={p.title} item={p} index={i} accent={colors.coral} />
            ))}
          </View>
        </View>
      </View>

      {/* 3. RESEARCH QUESTIONS */}
      <Section image={SECTION_IMAGES.questions} reverse icon="help-circle">
        <SectionHeader eyebrow="03 · Research Questions" title="What this research asks" />
        <NumberedList items={QUESTIONS} gradient={gradients.cyan} />
      </Section>

      {/* 4. RESEARCH OBJECTIVES */}
      <Section image={SECTION_IMAGES.objectives} tinted icon="flag">
        <SectionHeader eyebrow="04 · Research Objectives" title="What this research aims to achieve" />
        <NumberedList items={OBJECTIVES} gradient={gradients.primary} />
      </Section>

      {/* 5. SCOPE */}
      <Section image={SECTION_IMAGES.scope} reverse icon="layers">
        <SectionHeader eyebrow="05 · Research Scope" title="Boundaries, dataset & users" />
        <View style={{ gap: 14 }}>
          {SCOPE.map((s, i) => (
            <IconCard key={s.title} item={s} index={i} accent={colors.teal} />
          ))}
        </View>
      </Section>

      {/* 6. SIGNIFICANCE */}
      <Section image={SECTION_IMAGES.significance} tinted icon="ribbon">
        <SectionHeader eyebrow="06 · Research Significance" title="Clinical & practical impact" />
        <View style={{ gap: 14 }}>
          {SIGNIFICANCE.map((s, i) => (
            <IconCard key={s.title} item={s} index={i} accent={colors.primaryLight} />
          ))}
        </View>
      </Section>

      {/* 7. ADDITIONAL INFO */}
      <View style={styles.sectionOuter}>
        <View style={styles.sectionInner}>
          <SectionHeader eyebrow="07 · Know your feet" title="Symptoms, risk factors & prevention" />
          <View style={{ marginBottom: 22 }}>
            <InteractiveImage uri={SECTION_IMAGES.info} height={isDesktop ? 260 : 190} icon="heart" />
          </View>
          <View style={styles.grid}>
            <BulletCard title="Symptoms" icon="pulse-outline" items={SYMPTOMS} color={colors.coral} delay={0} />
            <BulletCard title="Risk factors" icon="warning-outline" items={RISKS} color={colors.amber} delay={120} />
            <BulletCard title="Prevention tips" icon="shield-checkmark-outline" items={TIPS} color={colors.green} delay={240} />
          </View>
        </View>
      </View>

      {/* CTA */}
      <View style={styles.sectionOuter}>
        <View style={styles.sectionInner}>
          <Animated.View entering={FadeInUp.duration(700)}>
            <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.cta, isDesktop && { flexDirection: 'row', alignItems: 'center', gap: 30 }]}>
              <View style={{ flex: isDesktop ? 1.3 : undefined }}>
                <T variant="small" color={colors.cyan} style={{ fontFamily: fonts.semibold, letterSpacing: 1.5 }}>INTO THE SYSTEM</T>
                <T variant="h2" color="#fff" style={{ marginVertical: 8 }}>Ready to check your feet?</T>
                <T color="#E0E7FF">Create a free account to run detections, track your BMI and keep a full history of your results.</T>
                <View style={[styles.heroBtns, { marginTop: 22 }]}>
                  <Button title="Login" variant="light" icon="log-in-outline" onPress={() => router.push('/login')} />
                  <Button title="Register" variant="coral" icon="person-add-outline" onPress={() => router.push('/register')} />
                </View>
              </View>
              <View style={{ flex: isDesktop ? 1 : undefined, marginTop: isDesktop ? 0 : 22 }}>
                <InteractiveImage uri={SECTION_IMAGES.cta} height={220} icon="rocket" />
              </View>
            </LinearGradient>
          </Animated.View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { paddingVertical: 56, paddingHorizontal: 18 },
  heroTitle: { fontFamily: fonts.bold, fontSize: 50, lineHeight: 62, color: '#fff', marginTop: 16 },
  heroTagline: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 26, color: '#fff', marginTop: 10 },
  heroSub: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 26, color: '#E0E7FF', marginTop: 14, maxWidth: 560 },
  heroBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 26 },
  heroImg: { borderWidth: 4, borderColor: 'rgba(255,255,255,0.25)' },
  stats: { flexDirection: 'row', gap: 30, marginTop: 34, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  sectionOuter: { paddingVertical: 48, paddingHorizontal: 18 },
  sectionInner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  eyebrow: { fontFamily: fonts.semibold, color: colors.teal, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  iconBubble: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  num: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  stageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stage: { flexGrow: 1, minWidth: 120, padding: 14, borderTopWidth: 4 },
  cta: { borderRadius: radius.lg, padding: 30 },
});
