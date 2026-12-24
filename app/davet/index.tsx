import { useRouter } from 'expo-router';
import { useState } from 'react';
import { parseCode } from '../../src/domain';
import { Button, Field, Problem, Screen } from '../../src/ui';

export default function EnterCode() {
  const router = useRouter();
  const [input, setInput] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const open = () => {
    const kod = parseCode(input);
    if (kod) router.replace({ pathname: '/davet/[kod]', params: { kod } });
    else setProblem('Bu kod eksik ya da hatalı. Kod 8 harf ve rakamdan oluşur.');
  };
  return (
    <Screen title="Davet kodu" footer={<Button label="İddiayı aç" disabled={!input.trim()} onPress={open} />}>
      <Field label="Arkadaşının gönderdiği kod ya da link" value={input} autoCapitalize="characters" autoCorrect={false}
        onChangeText={(v) => { setInput(v); setProblem(null); }} onSubmitEditing={open} />
      <Problem>{problem}</Problem>
    </Screen>
  );
}
