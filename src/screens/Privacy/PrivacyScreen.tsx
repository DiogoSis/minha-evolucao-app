// Also the explanation Health Connect asks for ("por que este app pede acesso").
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { screenStyles } from '../../ui/components/Layout';
import { space, type } from '../../ui/theme';

const SECTIONS: [string, string][] = [
  [
    'O que o app lê',
    'Do Health Connect, só a contagem de Passos (total por dia), e apenas se você conectar o relógio. Da balança Yoda1, o peso, quando você inicia uma captura. Só leitura: o app nunca grava nada no Health Connect.',
  ],
  [
    'Para que serve',
    'Para mostrar como você está evoluindo: médias, tendências, metas e estimativas calculadas a partir do seu peso e dos seus passos. Nada além disso.',
  ],
  [
    'Seu perfil',
    'Altura, data de nascimento e sexo são opcionais e servem só para os cálculos (IMC, gasto em repouso, distância). Ficam guardados apenas neste celular, e você pode apagar ou mudar quando quiser em Ajustes › Perfil.',
  ],
  [
    'Nutrição e lembretes',
    'Rotina, esportes, restrições, alergias, condições de saúde, água e treinos marcados ficam só neste celular e servem para calcular as calorias, o prato e a meta de água. Os lembretes são notificações locais agendadas pelo próprio celular: nada passa por servidor. Desligue-os em Ajustes › Nutrição e rotina.',
  ],
  [
    'Onde ficam seus dados',
    'Só neste celular. Nada é enviado para a internet, não há conta, anúncios nem compartilhamento com terceiros. Você só envia um arquivo se escolher exportar; o backup completo inclui o perfil.',
  ],
  [
    'Você decide',
    'Conecte ou desconecte a balança e o relógio em Ajustes › Conexões; o que já foi salvo continua no app. Pode tirar o acesso quando quiser em Health Connect › Permissões de apps › Minha evolução. Apagar o app apaga também o que ele guardou.',
  ],
  [
    'Sobre as estimativas',
    'IMC, % de gordura, massa magra, gasto em repouso (TMB) e distância são estimativas por fórmula, pensadas para adultos. Não são diagnóstico. Em caso de dúvida sobre sua saúde, converse com um profissional.',
  ],
];

export function PrivacyScreen() {
  return (
    <SafeAreaView edges={['bottom']} style={screenStyles.root}>
      <ScrollView contentContainerStyle={screenStyles.content}>
        <Text accessibilityRole="header" style={type.h2}>
          Seus dados são seus
        </Text>
        <Text style={[type.body, { marginTop: space.sm }]}>
          Um resumo curto do que o Minha evolução faz com as suas informações.
        </Text>
        {SECTIONS.map(([title, text]) => (
          <View key={title} style={styles.section}>
            <Text accessibilityRole="header" style={type.h3}>
              {title}
            </Text>
            <Text style={[type.body, { marginTop: space.xs }]}>{text}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ section: { marginTop: space.xl } });
