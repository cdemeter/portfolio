"use client";

import React, { useState, useRef, useEffect } from "react";

export default function SipowiczRack() {
  const [powerOn, setPowerOn] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);

  // The 4 Core Parameters
  const [interrogation, setInterrogation] = useState(14); // 0 to 24 dB
  const [roughUp, setRoughUp] = useState(0.4);            // 0.0 to 1.0
  const [shortFuse, setShortFuse] = useState(-1.5);       // -12 to 0 dB
  const [tears, setTears] = useState(0.85);               // 0 to 1.0 (Dry/Wet)

  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const shaperRef = useRef<WaveShaperNode | null>(null);
  const wetGainRef = useRef<GainNode | null>(null);
  const dryGainRef = useRef<GainNode | null>(null);

  // Build non-linear transfer curve matching SipowiczDSP.cpp
  const makeDistortionCurve = (driveDb: number, clipAmount: number) => {
    const n = 4096;
    const curve = new Float32Array(n);
    const drive = Math.pow(10, driveDb / 20);

    for (let i = 0; i < n; ++i) {
      const x = (i * 2) / n - 1;
      const pushed = x * drive;

      // Asymmetric tube transfer function
      let wet = pushed > 0 
        ? Math.tanh(pushed * (1 + 0.5 * clipAmount))
        : Math.tanh(pushed) * (1 - 0.2 * clipAmount);

      // Diode hard clip
      if (clipAmount > 0.5) {
        const threshold = 1 - (clipAmount - 0.5) * 0.8;
        wet = Math.max(-threshold, Math.min(threshold, wet));
      }

      curve[i] = wet;
    }
    return curve;
  };

  const initAudio = () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const shaper = ctx.createWaveShaper();
      shaper.curve = makeDistortionCurve(interrogation, roughUp);
      shaper.oversample = "4x";
      shaperRef.current = shaper;

      const wetGain = ctx.createGain();
      const dryGain = ctx.createGain();
      wetGainRef.current = wetGain;
      dryGainRef.current = dryGain;

      wetGain.gain.value = tears;
      dryGain.gain.value = 1 - tears;
    }
  };

  // Update DSP curve when knobs turn
  useEffect(() => {
    if (shaperRef.current) {
      shaperRef.current.curve = makeDistortionCurve(interrogation, roughUp);
    }
    if (wetGainRef.current && dryGainRef.current) {
      wetGainRef.current.gain.value = powerOn ? tears : 0;
      dryGainRef.current.gain.value = powerOn ? 1 - tears : 1;
    }
  }, [interrogation, roughUp, tears, powerOn]);

  const togglePlayback = () => {
    initAudio();
    const ctx = audioCtxRef.current!;

    if (isPlaying) {
      if (oscRef.current) {
        oscRef.current.stop();
        oscRef.current.disconnect();
      }
      setIsPlaying(false);
    } else {
      // Create a gritty test tone groove
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(110, ctx.currentTime); // A2 bass note

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1200, ctx.currentTime);

      osc.connect(filter);

      // Connect dry and wet paths
      filter.connect(dryGainRef.current!);
      dryGainRef.current!.connect(ctx.destination);

      filter.connect(shaperRef.current!);
      shaperRef.current!.connect(wetGainRef.current!);
      wetGainRef.current!.connect(ctx.destination);

      osc.start();
      oscRef.current = osc;
      setIsPlaying(true);
    }
  };

  return (
    <div className="w-full max-w-2xl bg-[#1c2128] border-2 border-[#3b4252] rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-5 select-none font-mono text-slate-200">
      
      {/* 1990s Hardware Rack Header */}
      <div className="flex items-center justify-between border-b-2 border-[#2e3440] pb-3 mb-5">
        <div className="flex items-center gap-3">
          {/* Glowing Red Vintage Power Jewel */}
          <div className={`w-4 h-4 rounded-full border-2 border-slate-900 transition-all ${
            powerOn ? "bg-rose-500 shadow-[0_0_12px_#f43f5e]" : "bg-rose-950"
          }`} />
          <div>
            <h2 className="text-sm font-extrabold tracking-widest text-[#e5e9f0] uppercase">
              The Andy Sipowicz School for Sensitivity Training
            </h2>
            <p className="text-[10px] text-slate-400 font-sans tracking-tight">
              15th Precinct Harmonic Tube Saturator &amp; Diode Limiter • VST3 / AUv3
            </p>
          </div>
        </div>

        {/* Power Bypass Switch */}
        <button
          onClick={() => setPowerOn(!powerOn)}
          className={`px-3 py-1 text-xs font-bold rounded border transition-colors ${
            powerOn
              ? "bg-rose-600/20 text-rose-400 border-rose-500"
              : "bg-slate-800 text-slate-500 border-slate-700"
          }`}
        >
          {powerOn ? "ENGAGED" : "BYPASS"}
        </button>
      </div>

      {/* The 4 Interrogation Knobs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center my-4">
        
        {/* Knob 1: Interrogation Level (Drive) */}
        <div className="p-3 bg-[#161a21] border border-slate-800 rounded-lg flex flex-col items-center">
          <span className="text-[11px] font-bold text-amber-400">INTERROGATION</span>
          <span className="text-[9px] text-slate-500">Input Drive</span>
          <input
            type="range"
            min="0"
            max="24"
            step="0.5"
            value={interrogation}
            onChange={(e) => setInterrogation(parseFloat(e.target.value))}
            className="w-24 mt-3 accent-amber-400 cursor-pointer"
          />
          <span className="text-xs font-bold text-slate-300 mt-2">+{interrogation.toFixed(1)} dB</span>
        </div>

        {/* Knob 2: Rough Up (Diode Clip) */}
        <div className="p-3 bg-[#161a21] border border-slate-800 rounded-lg flex flex-col items-center">
          <span className="text-[11px] font-bold text-rose-400">ROUGH UP</span>
          <span className="text-[9px] text-slate-500">Diode Clip</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={roughUp}
            onChange={(e) => setRoughUp(parseFloat(e.target.value))}
            className="w-24 mt-3 accent-rose-500 cursor-pointer"
          />
          <span className="text-xs font-bold text-slate-300 mt-2">{Math.round(roughUp * 100)}%</span>
        </div>

        {/* Knob 3: Short Fuse (Ceiling) */}
        <div className="p-3 bg-[#161a21] border border-slate-800 rounded-lg flex flex-col items-center">
          <span className="text-[11px] font-bold text-cyan-400">SHORT FUSE</span>
          <span className="text-[9px] text-slate-500">Brickwall Limiter</span>
          <input
            type="range"
            min="-12"
            max="0"
            step="0.5"
            value={shortFuse}
            onChange={(e) => setShortFuse(parseFloat(e.target.value))}
            className="w-24 mt-3 accent-cyan-400 cursor-pointer"
          />
          <span className="text-xs font-bold text-slate-300 mt-2">{shortFuse.toFixed(1)} dBFS</span>
        </div>

        {/* Knob 4: Tears (Wet/Dry) */}
        <div className="p-3 bg-[#161a21] border border-slate-800 rounded-lg flex flex-col items-center">
          <span className="text-[11px] font-bold text-emerald-400">TEARS</span>
          <span className="text-[9px] text-slate-500">Wet / Dry Blend</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={tears}
            onChange={(e) => setTears(parseFloat(e.target.value))}
            className="w-24 mt-3 accent-emerald-400 cursor-pointer"
          />
          <span className="text-xs font-bold text-slate-300 mt-2">{Math.round(tears * 100)}% Wet</span>
        </div>
      </div>

      {/* Footer Controls & Live Sound Demo */}
      <div className="mt-5 pt-3 border-t-2 border-[#2e3440] flex items-center justify-between">
        <button
          onClick={togglePlayback}
          className={`px-4 py-2 rounded-lg font-bold text-xs transition-transform active:scale-95 flex items-center gap-2 ${
            isPlaying
              ? "bg-rose-600 text-white shadow-[0_0_12px_#f43f5e]"
              : "bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md"
          }`}
        >
          <span>{isPlaying ? "⏹️ STOP TONE" : "▶️ PLAY TEST GROOVE"}</span>
        </button>

        <div className="text-[11px] text-slate-500 font-sans">
          <span>DSP Engine: Pure C++ waveshaping via Web Audio</span>
        </div>
      </div>
    </div>
  );
}
