import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT } from '@/components/app-tabs';
import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthNote } from '@/components/auth/auth-text';
import { BrandButton } from '@/components/auth/brand-button';
import { FormMessage } from '@/components/auth/form-message';
import { TextField } from '@/components/auth/text-field';
import { Chip } from '@/components/chip';
import { Radius, Spacing } from '@/constants/theme';
import { useBrandColors } from '@/hooks/use-brand-colors';
import {
  formatBytes,
  friendlyFileError,
  LABEL_SUGGESTIONS,
  MAX_LABELS,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_PAGES,
  toggleLabel,
  validatePickedFile,
  validateSubjectName,
  type PickedFile,
  type Subject,
} from '@/lib/files';
import { createSubject, listSubjects, uploadStudyFile, type UploadStage } from '@/lib/files-api';

/** Figma "Add learning files": pick a PDF, file it under a subject (+ labels), upload. */
export default function AddFileScreen() {
  const colors = useBrandColors();
  const insets = useSafeAreaInsets();

  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [subjectsError, setSubjectsError] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [addingSubject, setAddingSubject] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newSubjectError, setNewSubjectError] = useState<string | null>(null);
  const [savingSubject, setSavingSubject] = useState(false);

  const [labels, setLabels] = useState<string[]>([]);
  const [customLabel, setCustomLabel] = useState('');

  const [stage, setStage] = useState<UploadStage | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const applySubjects = (list: Subject[]) => {
    setSubjects(list);
    // No subjects yet: open the "new subject" field straight away.
    if (list.length === 0) setAddingSubject(true);
    if (list.length === 1) setSubjectId(list[0].id);
  };

  const loadSubjects = () =>
    listSubjects()
      .then(applySubjects)
      .catch((e) => setSubjectsError(friendlyFileError(e)));

  useEffect(() => {
    let active = true;
    listSubjects()
      .then((list) => active && applySubjects(list))
      .catch((e) => active && setSubjectsError(friendlyFileError(e)));
    return () => {
      active = false;
    };
  }, []);

  const pickFile = async () => {
    setFormError(null);
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    const file: PickedFile = {
      uri: asset.uri,
      name: asset.name,
      size: asset.size ?? asset.file?.size ?? null,
      mimeType: asset.mimeType ?? asset.file?.type ?? null,
      webFile: Platform.OS === 'web' ? asset.file : null,
    };
    const error = validatePickedFile(file);
    setFileError(error);
    setPicked(error ? null : file);
  };

  const saveSubject = async () => {
    const error = validateSubjectName(newSubject, subjects ?? []);
    setNewSubjectError(error);
    if (error) return;
    setSavingSubject(true);
    try {
      const subject = await createSubject(newSubject);
      setSubjects((list) => [...(list ?? []), subject].sort((a, b) => a.name.localeCompare(b.name)));
      setSubjectId(subject.id);
      setNewSubject('');
      setAddingSubject(false);
    } catch (e) {
      setNewSubjectError(friendlyFileError(e));
    } finally {
      setSavingSubject(false);
    }
  };

  const addCustomLabel = () => {
    setLabels((current) => toggleLabel(current, customLabel));
    setCustomLabel('');
  };

  const upload = async () => {
    if (!picked) {
      setFormError('Choose a PDF first.');
      return;
    }
    if (!subjectId) {
      setFormError('Pick a subject for this file, or add a new one.');
      return;
    }
    setFormError(null);
    try {
      await uploadStudyFile(picked, subjectId, labels, setStage);
      // The Library shows Ready (or why it failed) and refreshes when it comes into view.
      router.back();
    } catch (e) {
      setFormError(friendlyFileError(e));
    } finally {
      setStage(null);
    }
  };

  const busy = stage !== null;
  const customLabels = labels.filter((l) => !LABEL_SUGGESTIONS.some((s) => s.toLowerCase() === l.toLowerCase()));

  return (
    <AuthScreen
      title="Add your learning files"
      subtitle="Upload a PDF and we’ll read it page by page, so every quiz can point back to its source."
      onBack={() => (busy ? undefined : router.back())}
      bottomInset={TAB_BAR_HEIGHT + Math.max(insets.bottom, Spacing.two) + Spacing.four}>
      {/* 1. File */}
      <Pressable
        onPress={pickFile}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={picked ? `Selected ${picked.name}. Tap to change.` : 'Choose a PDF file'}
        style={({ pressed }) => [
          styles.dropZone,
          { borderColor: fileError ? colors.error : colors.accent, backgroundColor: colors.field },
          pressed && styles.pressed,
        ]}>
        {picked ? (
          <>
            <Text style={styles.zoneIcon}>📄</Text>
            <Text style={[styles.zoneTitle, { color: colors.text }]} numberOfLines={2}>
              {picked.name}
            </Text>
            <Text style={[styles.zoneHint, { color: colors.textSecondary }]}>
              {picked.size ? `${formatBytes(picked.size)} · ` : ''}Tap to choose a different file
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.zoneIcon}>☁️</Text>
            <Text style={[styles.zoneTitle, { color: colors.text }]}>Upload PDF</Text>
            <View style={[styles.choose, { backgroundColor: colors.accent }]}>
              <Text style={styles.chooseText}>Choose file</Text>
            </View>
            <Text style={[styles.zoneHint, { color: colors.textSecondary }]}>
              PDF only · up to {formatBytes(MAX_UPLOAD_BYTES)} and {MAX_UPLOAD_PAGES} pages
            </Text>
          </>
        )}
      </Pressable>
      <FormMessage message={fileError} />

      {/* 2. Subject (required) */}
      <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
        Subject
      </Text>
      {subjects === null && !subjectsError ? <ActivityIndicator color={colors.accent} /> : null}
      {subjectsError ? (
        <>
          <FormMessage message={subjectsError} />
          <BrandButton
            label="Try again"
            variant="outline"
            onPress={() => {
              setSubjectsError(null);
              loadSubjects();
            }}
          />
        </>
      ) : null}
      {subjects ? (
        <View style={styles.chips}>
          {subjects.map((s) => (
            <Chip key={s.id} label={s.name} selected={s.id === subjectId} onPress={() => setSubjectId(s.id)} />
          ))}
          {!addingSubject ? <Chip label="+ New subject" dashed onPress={() => setAddingSubject(true)} /> : null}
        </View>
      ) : null}
      {addingSubject ? (
        <View style={styles.inlineForm}>
          <TextField
            label="Subject name, e.g. Biology"
            icon="📚"
            value={newSubject}
            onChangeText={setNewSubject}
            autoCapitalize="words"
            maxLength={40}
            returnKeyType="done"
            onSubmitEditing={saveSubject}
            error={newSubjectError}
          />
          <BrandButton label="Add subject" variant="outline" onPress={saveSubject} loading={savingSubject} />
        </View>
      ) : null}

      {/* 3. Labels (optional) */}
      <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
        Labels <Text style={[styles.optional, { color: colors.textSecondary }]}>(optional, up to {MAX_LABELS})</Text>
      </Text>
      <View style={styles.chips}>
        {LABEL_SUGGESTIONS.map((label) => (
          <Chip
            key={label}
            label={label}
            selected={labels.some((l) => l.toLowerCase() === label.toLowerCase())}
            onPress={() => setLabels((current) => toggleLabel(current, label))}
          />
        ))}
        {customLabels.map((label) => (
          <Chip key={label} label={label} selected onPress={() => setLabels((current) => toggleLabel(current, label))} />
        ))}
      </View>
      <TextField
        label="Add your own label, e.g. Chapter 3"
        icon="🏷️"
        value={customLabel}
        onChangeText={setCustomLabel}
        maxLength={24}
        returnKeyType="done"
        onSubmitEditing={addCustomLabel}
      />

      {/* 4. Upload */}
      <FormMessage message={formError} />
      {busy ? (
        <Text style={[styles.stage, { color: colors.textSecondary }]} accessibilityLiveRegion="polite">
          {stage === 'uploading' ? 'Uploading your PDF…' : 'Reading your PDF page by page…'}
        </Text>
      ) : null}
      <BrandButton label="Upload" onPress={upload} loading={busy} disabled={!picked || !subjectId} />
      <AuthNote>🔒 Files stay private to your account.</AuthNote>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  dropZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: Radius.card,
    paddingVertical: Spacing.four,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    gap: Spacing.two,
  },
  zoneIcon: { fontSize: 36 },
  zoneTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  zoneHint: { fontSize: 12, textAlign: 'center' },
  choose: { borderRadius: Radius.pill, paddingHorizontal: 20, paddingVertical: 10 },
  chooseText: { fontSize: 14, fontWeight: '800', color: '#10202f' },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginTop: Spacing.two },
  optional: { fontSize: 13, fontWeight: '500' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  inlineForm: { gap: Spacing.two },
  stage: { fontSize: 14, textAlign: 'center' },
  pressed: { opacity: 0.8 },
});
