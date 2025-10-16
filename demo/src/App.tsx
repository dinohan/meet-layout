import styles from "./App.module.css";
import { ControlPannel } from "./components/ControlPannel";
import { Layout } from "./components/Layout";

function App() {
  return (
    <div className={styles.app}>
      <Layout />
      <ControlPannel />
    </div>
  );
}

export default App;
