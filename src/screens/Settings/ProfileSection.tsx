import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { useProfile } from '../../hooks/useData';
import { Button } from '../../ui/components/Button';
import { ProfileForm, draftAge, draftFromProfile, readDraft, type ProfileDraft } from '../../ui/components/ProfileForm';
import { space, type } from '../../ui/theme';
import type { Busy } from './types';

/** Height, birth date and sex. The form follows the saved profile until the person starts typing. */
export function ProfileSection({ busy, run }: Busy) {
  const profile = useProfile();
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(profile.data));
  const [seen, setSeen] = useState(profile.data);
  const [dirty, setDirty] = useState(false);
  const [tried, setTried] = useState(false);
  const [message, setMessage] = useState('');
  if (seen !== profile.data) {
    setSeen(profile.data);
    if (!dirty) setDraft(draftFromProfile(profile.data));
  }
  const age = draftAge(draft);

  const save = () => {
    setTried(true);
    const { profile: parsed, errors } = readDraft(draft);
    if (errors.height || errors.birth) return;
    void run(
      'profile',
      async () => {
        await profile.save(parsed);
        setDirty(false);
        setTried(false);
        setMessage('Perfil salvo. As estimativas foram recalculadas.');
      },
      () => Alert.alert('Não foi possível salvar o perfil', 'Tente novamente.'),
    );
  };

  return (
    <>
      <Text style={type.body}>
        Opcional. Com altura, idade e sexo o app calcula IMC, estimativas de composição e a distância dos passos.
      </Text>
      <ProfileForm
        value={draft}
        onChange={d => {
          setDraft(d);
          setDirty(true);
          setMessage('');
        }}
        showErrors={tried}
      />
      <Text style={[type.small, { marginTop: space.sm }]}>
        {age != null ? `Idade: ${age} anos` : 'Idade: informe a data de nascimento.'}
      </Text>
      <Button title={busy === 'profile' ? 'Salvando…' : 'Salvar perfil'} disabled={!!busy || !dirty} onPress={save} />
      <Text accessibilityLiveRegion="polite" style={[type.small, { marginTop: space.xs, minHeight: 20 }]}>
        {message}
      </Text>
    </>
  );
}
