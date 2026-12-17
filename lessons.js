// Each lesson introduces one listening question. Tasks refer to existing controls.
export const lessons = [
  { title:'Your first patch', short:'First patch', modules:'Oscillator · Output',
    goal:'Connect an oscillator to the output and hear how waveform changes tone.',
    insight:'A sine wave contains one frequency. A saw wave adds higher harmonics, so the same note sounds brighter.',
    question:'What changes when you switch from sine to saw at 220 Hz?',
    answers:['The note rises an octave','The tone gets brighter','The note plays faster'], correct:1,
    hint:'Pitch follows the frequency in Hz. Listen for the extra buzz in the saw wave.' },
  { title:'Play a note', modules:'Keyboard · ADSR · VCA',
    goal:'Give a continuous tone a beginning, a body and an end with a keyboard and an envelope.',
    insight:'Pitch chooses the note. Gate tells the envelope when a key is down. The VCA multiplies the oscillator by that envelope.',
    question:'Which envelope control sets the level while a key stays down after decay?',
    answers:['Attack','Release','Sustain'], correct:2, hint:'Attack, decay and release are times. Look for a percentage.' },
  { title:'Shape and move', modules:'Filter · LFO · Attenuator',
    goal:'Make a held note change over time. Compare a moving filter with pitch vibrato.',
    insight:'An LFO repeats a control voltage. Its destination determines what moves. The attenuator scales the motion without changing its speed.',
    question:'How do you make an LFO sweep shallower at the same speed?',
    answers:['Lower attenuator depth','Increase LFO rate','Raise output level'], correct:0, hint:'Rate counts cycles per second. Depth controls the size of the change.' },
  { title:'See and mix', modules:'Mixer · Noise · Scope',
    goal:'Blend two signals, then use the scope to find where their shapes change.',
    insight:'The mixer adds scaled inputs. The scope measures voltage over time at the point you patch it. Its display settings leave the audio alone.',
    question:'What happens when you double the scope time window?',
    answers:['The pitch drops','You see twice as much time','The mixer gets louder'], correct:1, hint:'The scope is a measuring instrument. Its horizontal axis represents time.' },
  { title:'Sequence a patch', modules:'Clock · Sequencer',
    goal:'Send clock pulses to a sequencer and turn a repeating pitch pattern into a rhythm.',
    insight:'A rising clock edge advances the counter. A gate tells the envelope to play a note. A rest still uses a step.',
    question:'What does switching off one step’s gate do?',
    answers:['Stops the clock','Shortens the loop','Leaves a rest in the pattern'], correct:2, hint:'Count the pulses. A step still takes time when its gate is off.' },
  { title:'Evolving sequence', modules:'Divider · Accent',
    goal:'Build a second rhythm from the same clock, then shape each hit with a short decay.',
    insight:'A divider counts pulses. An Accent opens an audio path on a trigger and fades it back to zero. The trigger chooses when, and decay sets how long.',
    question:'A ÷4 divider receives 16 pulses after reset. How many get through?',
    answers:['4','8','12'], correct:0, hint:'Count pulses 1, 5, 9 and 13. The first passes, then every fourth.' },
  { title:'Independent cycles', modules:'Instruments · Orbits · Phrase',
    goal:'Layer independent loops, watch them realign and launch a one-shot phrase from a key.',
    insight:'Each looping track has its own counter. With a shared pulse and start, the least common multiple tells you when the tracks meet again.',
    question:'After a shared start, how many pulses until 5- and 7-step loops restart together?',
    answers:['12','35','105'], correct:1, hint:'Find the first number divisible by both 5 and 7. Leave the third track out for now.' },
];
export const lessonUrl = n => n === 1 ? './' : 'voice.html' + (n === 2 ? '' : '?lesson=' + n);

// Match demonstrations by stable name, independently of their order in the picker.
export const experiments = {
  'Compare waveforms':['waveform','Compare waveforms','Switch between Sine and Saw at the same pitch. Which sounds brighter?'],
  'Hear an octave':['pitch','Drop an octave','Move Pitch from 440 Hz to 220 Hz. The wave now repeats half as often.'],
  'Short pluck':['sustain','Hold the sound','Raise Sustain above 50%, then hold a key again. Does the note still fade away?'],
  'Slow swell':['release','Shorten the tail','Reduce Release below 300 ms. Play and release a note again.'],
  'Repeating filter sweep':['attenuation','Narrow the sweep','Set Depth between 1% and 24%. Play the same note and listen for a smaller change in brightness.'],
  'Envelope filter pluck':['decay','Shorten the pluck','Lower Decay below 100 ms. Listen for the brightness to fade sooner.'],
  'Pitch vibrato':['attenuation','Widen the vibrato','Raise Depth above 35%. Keep the LFO rate fixed and listen to the pitch range.'],
  'Separate loudness and brightness':['release','Separate the tails','Reduce the main ADSR Release below 300 ms. Compare its effect with Filter envelope Decay.'],
  'Oscillator and noise blend':['mixerB','Bring in noise','Raise Mixer B to at least 50%. Play a note and compare the rougher trace on Scope A.'],
  'Noise percussion':['mixerA','Blend the darker hit','Raise Mixer A above 50%. Lower B, then tap a key to hear the darker noise alone.'],
  'Monitor a signal inline':['cutoffStep','Follow the signal','Move Cutoff while playing. Listen for the change after the scope tap.'],
  'Sixteen-step call and response':['step','Change the answer','Open Edit sequence. Choose Steps 9–16 and change the pitch of step 9. Listen on the next pass.'],
  'Syncopated pulses':['gate','Move a rest','Open Edit sequence and turn on the gate for step 2. Listen for the extra hit.'],
  'Reset the sequence with a key':['key','Restart on a pulse','Tap a key in Sources halfway through the loop. The next pulse goes back to step 1.'],
  'Play keys over a bassline':['key','Add a live lead','Play keys in Sources while the bass repeats. Compare the two envelopes on the scope.'],
  'Evolving groove':['mixerB','Isolate the bass','Turn Mixer B down to 0% to remove the divided noise accent. Bring it back to compare.'],
  'Pitched percussion':['accentDecay','Lengthen the hit','Raise Accent Decay above 200 ms. Notice how much more of the pitch you hear.'],
  'Clock the sequencer through a divider':['dividerRatio','Slow one track','Set Divide by to 4. Compare the master clock on Scope A with the slower pulses on B.'],
  'Lead over an evolving groove':['key','Play over the groove','Open Sources and play a lead over the moving bass and accents.'],
  'Five against seven':['orbit','Watch the loops','Open Orbits. Follow the 5- and 7-step rings and predict when they will meet again.'],
  'Eight-bar answering phrase':['long','Explore the long phrase','Open the Eight-bar phrase editor and choose Steps 121–128. The bass keeps repeating underneath.'],
  'One key starts a phrase':['key','Launch a phrase','Tap a key in Sources. Release it and listen as the eight-step phrase continues to its end.'],
};

export const voiceConnections = [
  ['oscOut','vcaIn','Oscillator Audio out','VCA Audio in','Feed the continuous tone into the amplifier.'],
  ['vcaOut','audioIn','VCA Audio out','Output Audio in','Route the amplifier to the speakers. It will stay silent until you open it.'],
  ['pitchOut','pitchIn','Keyboard Pitch out','Oscillator Pitch in','Choose the frequency with each key.'],
  ['gateOut','gateIn','Keyboard Gate out','ADSR Gate in','Tell the envelope when you press and release a key.'],
  ['envOut','cvIn','ADSR Envelope out','VCA CV in','Use the envelope to open and close the amplifier.'],
];
export function meetsChallenge(name, state, baseline, event) {
  switch (name) {
    case 'Compare waveforms': return state.compared;
    case 'Hear an octave': return state.pitch === 12;
    case 'Short pluck': return baseline.sustain > 50 ? state.sustain < 25 : state.sustain > 50;
    case 'Slow swell': case 'Separate loudness and brightness': return state.release < 300;
    case 'Repeating filter sweep': return state.attenuation > 0 && state.attenuation < 25;
    case 'Envelope filter pluck': return state.decay < 100;
    case 'Pitch vibrato': return state.attenuation > 35;
    case 'Oscillator and noise blend': return state.mixerB >= 50;
    case 'Noise percussion': return state.mixerA > 50;
    case 'Monitor a signal inline': return state.cutoffStep !== baseline.cutoffStep;
    case 'Sixteen-step call and response': return Number.isFinite(state.steps?.[8]?.pitch) && state.steps[8].pitch !== baseline.steps[8].pitch;
    case 'Syncopated pulses': return state.steps?.[1]?.on === true;
    case 'Evolving groove': return state.mixerB === 0;
    case 'Pitched percussion': return state.accentDecay > 200;
    case 'Clock the sequencer through a divider': return state.dividerRatio === 4;
    default: return experiments[name]?.[0] === event;
  }
}

// The suggested patches build a second listening experiment on the first.
export const comparisons={
  'Repeating filter sweep':{
    target:'lfoRate', title:'Change the speed',
    text:'Keep Depth above zero. In Sources, raise LFO Rate to 3 Hz or more. Hold a note and compare the speed with the size of the sweep.',
    test:s=>s.attenuation>0 && s.lfoRate>=3
  },
  'Oscillator and noise blend':{
    target:'mixerA',title:'Isolate the noise',
    text:'Keep Mixer B up. Reduce Mixer A to 0% and tap a key. Compare the irregular trace with the repeating oscillator.',
    test:s=>s.mixerA===0 && s.mixerB>0
  },
  'Play keys over a bassline':{
    target:'gate',title:'Make space for the lead',
    text:'Open Edit sequence and switch off the gate for step 2. Play over the new rest. The keyboard still has its own envelope.',
    test:s=>s.steps?.[1]?.on===false
  },
  'Lead over an evolving groove':{
    target:'dividerRatio',title:'Space out the accents',
    text:'Change Divide by from 4 to 2. The bass keeps its pace while the percussion hits twice as often. Play the same lead again.',
    test:s=>s.dividerRatio===2
  },
  'Five against seven':{
    target:'mixerC',title:'Hear just two cycles',
    text:'Close Orbits and turn Mixer C to 0% to remove the three-step percussion. Count the bass and answer loops until their starts coincide.',
    test:s=>s.mixerC===0
  }
};
