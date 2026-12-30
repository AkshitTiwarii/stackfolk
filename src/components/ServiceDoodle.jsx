/* eslint-disable react/prop-types */
import './ServiceDoodle.css'

// One small moving drawing for each kind of service, in the ink and tangerine of the home page.
const DOODLES = {
  hackathons: (
    <>
      <g className="dd-shine"><path d="M44 34 34 26M40 54H26M156 34 166 26M160 54H174M100 14V4" /></g>
      <path d="M70 34H52C52 58 62 68 78 70M130 34H148C148 58 138 68 122 70" />
      <path d="M68 24H132C132 62 124 86 100 86S68 62 68 24Z" fill="#fff" />
      <path className="dd-pop" d="M100 38 105 49 117 50 108 58 111 70 100 63 89 70 92 58 83 50 95 49Z" fill="#ff681c" />
      <path d="M100 86V104M78 122C78 110 88 104 100 104S122 110 122 122Z" fill="#0b0b0b" />
    </>
  ),
  'tech-events': (
    <>
      <path className="dd-wave" d="M58 40C46 54 46 72 58 86M142 40C154 54 154 72 142 86" />
      <path className="dd-wave dd-wave--2" d="M42 28C22 50 22 76 42 98M158 28C178 50 178 76 158 98" />
      <g className="dd-sway">
        <path d="M100 86V122M80 122H120" />
        <rect x="80" y="18" width="40" height="66" rx="20" fill="#fff" />
        <path d="M80 48H120V64C120 76 111 84 100 84S80 76 80 64Z" fill="#ff681c" />
        <path d="M91 34H109M91 41H109" />
        <path d="M70 58C70 80 82 94 100 94S130 80 130 58" />
      </g>
    </>
  ),
  dinners: (
    <>
      <path className="dd-steam" d="M84 82C76 72 92 64 84 52M102 82C94 70 110 60 102 46M120 82C112 72 128 64 120 52" />
      <g className="dd-lid">
        <path d="M46 92C46 58 70 40 100 40S154 58 154 92Z" fill="#fff" />
        <circle cx="100" cy="33" r="7" fill="#ff681c" />
        <path d="M62 80C66 66 76 57 88 54" />
      </g>
      <path d="M30 96H170C166 110 152 114 140 114H60C48 114 34 110 30 96Z" fill="#ff681c" />
    </>
  ),
  workshops: (
    <>
      <path d="M50 28H150V98H50Z" fill="#fff" />
      <path d="M50 28H150V42H50Z" fill="#0b0b0b" />
      <path d="M78 58 66 70 78 82M100 54 90 86" />
      <path className="dd-type" d="M110 62H136M110 78H128" stroke="#ff681c" />
      <path d="M32 98H168L160 114H40Z" fill="#ff681c" />
      <g className="dd-spin"><path d="M150 8 154 18 164 14 162 25 172 30 162 35 164 46 154 42 150 52 146 42 136 46 138 35 128 30 138 25 136 14 146 18Z" fill="#fff" /><circle cx="150" cy="30" r="5" fill="#0b0b0b" /></g>
    </>
  ),
  community: (
    <>
      <g className="dd-hop dd-hop--2"><circle cx="52" cy="56" r="17" fill="#fff" /><path d="M24 118C24 92 36 80 52 80S80 92 80 118Z" fill="#0b0b0b" /></g>
      <g className="dd-hop dd-hop--3"><circle cx="148" cy="56" r="17" fill="#fff" /><path d="M120 118C120 92 132 80 148 80S176 92 176 118Z" fill="#fff" /></g>
      <g className="dd-hop"><circle cx="100" cy="42" r="20" fill="#fff" /><path d="M91 40V43M109 40V43M91 50Q100 58 109 50" /><path d="M66 118C66 84 80 70 100 70S134 84 134 118Z" fill="#ff681c" /></g>
      <path d="M14 118H186" />
    </>
  ),
  partnerships: (
    <>
      <g className="dd-left"><path d="M34 36H94V54C108 46 116 56 116 66S108 86 94 78V98H34Z" fill="#fff" /></g>
      <g className="dd-right"><path d="M94 36H166V98H94V78C108 86 116 76 116 66S108 46 94 54Z" fill="#ff681c" /></g>
      <path className="dd-shine" d="M100 22V8M78 24 70 12M122 24 130 12" />
    </>
  ),
}

export default function ServiceDoodle({ kind }) {
  return <svg className="doodle" viewBox="0 0 200 130" aria-hidden="true">{DOODLES[kind] || DOODLES.partnerships}</svg>
}
