import { SafeAreaView, StatusBar, StyleSheet } from "react-native";

import { EndScreen } from "./src/screens/EndScreen";
import { GameBoardScreen } from "./src/screens/GameBoardScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { JoinCreateRoomScreen } from "./src/screens/JoinCreateRoomScreen";
import { LobbyScreen } from "./src/screens/LobbyScreen";
import { useAppStore } from "./src/store/app-store";
import { theme } from "./src/theme";

export default function App(): JSX.Element {
  const currentScreen = useAppStore((state) => state.currentScreen);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" />
      {currentScreen === "home" ? <HomeScreen /> : null}
      {currentScreen === "join-create" ? <JoinCreateRoomScreen /> : null}
      {currentScreen === "lobby" ? <LobbyScreen /> : null}
      {currentScreen === "game-board" ? <GameBoardScreen /> : null}
      {currentScreen === "end" ? <EndScreen /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background
  }
});
