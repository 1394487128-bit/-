import React from 'react';
import { Scene } from './components/Scene';

const App: React.FC = () => {
  return (
    <div className="w-full h-screen bg-[#020205] overflow-hidden font-sans">
      <Scene />
    </div>
  );
};

export default App;
