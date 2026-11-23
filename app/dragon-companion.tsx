"use client";
import { useEffect, useRef, useState } from "react";
import type { DragonController } from "./use-dragon-world";
import { DragonScene, DragonSprite } from "./dragon-scene";
import { availableDragonItems, clampDragonPosition, defaultDragonDecor, dragonEggs, dragonElements, dragonSlotLabels, dragonSlots, dragonStage, dragonSkillLabels, adultDragonSkills, supportsDragonFlight, supportsDragonTailAttack, supportsDragonClone, supportsDragonBreath } from "../lib/dragon-data";
import type { Dragon, DragonDecor, DragonElement, DragonSlot } from "../lib/dragon-types";
import { dragonBackgroundArt, dragonPropArt } from "../lib/dragon-art";
import { DragonFoodRewards } from "./dragon-food-rewards";

export function DragonFeedback({ controller }: { controller: DragonController }) {
  return <div aria-live="polite">
    {controller.pending && <p>드래곤의 달성·성장·보상 반영을 확인하고 있어요.</p>}
    {controller.error && <div role="alert"><p>{controller.error} 저장한 학습을 다시 할 필요는 없어요.</p>
      <button type="button" disabled={controller.pending} onClick={() => void controller.run(controller.retry ?? { action: "sync" })}>반영 다시 확인</button><button type="button" disabled={controller.pending} onClick={() => void controller.run({ action: "sync" })}>최신 상태 불러오기</button></div>}
  </div>;
}
export function DragonScreen({ controller }: { controller: DragonController }) {
  if (!controller.world) return <section className="dragon-screen" aria-label="드래곤 키우기">
    <DragonFeedback controller={controller} />
    {!controller.pending && !controller.error && <p>드래곤을 불러오는 중이에요.</p>}
  </section>;
  return <DragonWorldScreen controller={controller} />;
}
function DragonWorldScreen({ controller }: { controller: DragonController }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const world = controller.world!;
  const [selectedId, setSelectedId] = useState(world.dragons.at(-1)?.id ?? "");
  const [choosing, setChoosing] = useState(!world.dragons.length);
  const [keepingAdult, setKeepingAdult] = useState(false);
  const [element, setElement] = useState<DragonElement | null>(null);
  const [eggRequest, setEggRequest] = useState(() => crypto.randomUUID());
  const dragon = world.dragons.find((entry) => entry.id === selectedId) ?? world.dragons.at(-1);
  const upgradedSkills = dragon ? adultDragonSkills(dragon) : [];
  const canChooseEgg = world.eligible && !world.dragons.some((entry) => entry.days < 30);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return <section className="dragon-screen" aria-label="드래곤 키우기">
    <h3 ref={heading} tabIndex={-1}>드래곤의 공간</h3>
    <DragonFeedback controller={controller} />
    <p className="dragon-rewards">전체 보상 달성 {world.totalDays}일 · 보상 선택 기회 <strong>{world.credits}개</strong></p>
    <p>배경과 장식은 모두 기본 제공이에요. 3일 달성마다 받는 기회로 기능이나 먹이를 골라요.</p>
    {choosing && canChooseEgg ? <section className="dragon-egg-picker">
      <h3>{world.dragons.length ? "다음 친구를 만나볼까요?" : "첫 알을 골라 주세요"}</h3>
      <div className="dragon-baby-preview"><DragonSprite dragon={{ egg: 0, days: 1, element: null }} /><p>어떤 알이든 이런 아기로 만나요.<br />무늬와 속성은 관계없어요.</p></div>
      <div className="dragon-options">{dragonEggs.map((name, egg) => <button type="button" key={name} aria-label={name} disabled={controller.pending} onClick={async () => {
        if (await controller.run({ action: "egg", id: eggRequest, egg })) { setSelectedId(eggRequest); setChoosing(false); }
      }}><DragonSprite dragon={{ egg, days: 0, element: null }} />{name}</button>)}</div>
      <p>선택한 오늘은 0일이에요. 다음 달성일에 부화해요.</p>
      {dragon && <button type="button" onClick={() => setChoosing(false)}>기존 드래곤 보기</button>}
    </section> : dragon ? <>
      <div className="dragon-collection" aria-label="나의 드래곤 모아보기">{world.dragons.map((entry, index) => <button type="button" key={entry.id} aria-pressed={entry.id === dragon.id} onClick={() => { setSelectedId(entry.id); setElement(null); }}>{index + 1}번째 · {dragonStage(entry.days)}</button>)}</div>
      <h3>{dragon.element ? `${dragonElements[dragon.element]}의 ` : "무속성 "}{dragonStage(dragon.days)} · {dragon.days}/30일</h3>
      <progress max={30} value={dragon.days} aria-label="드래곤 성장" />
      {dragon.days === 0 && <p>알을 선택한 다음 달성일부터 자라요.</p>}
      {dragon.days === 1 && <p className="dragon-celebration">알에서 깨어났어요! 첫 만남을 축하해요 ✦</p>}
      {dragon.days === 18 && <p className="dragon-celebration">멋진 성체 드래곤이 되었어요! 스킬을 업그레이드해 보세요 ✦</p>}
      {dragon.days >= 30 && <p className="dragon-celebration">30일의 달성을 함께했어요! 이 친구와 계속 지내거나 새 알을 만날 수 있어요 ✦</p>}
      {canChooseEgg && <div className="dragon-options"><button type="button" onClick={() => setKeepingAdult(true)}>성체 드래곤 계속 키우기</button><button type="button" onClick={() => { setEggRequest(crypto.randomUUID()); setChoosing(true); setKeepingAdult(false); }}>다음 알 만나기</button></div>}
      {canChooseEgg && keepingAdult && <p role="status">이 친구와 계속 함께해요. 3일 보상은 계속 쌓이고, 다음 알은 나중에 골라도 돼요.</p>}
      {dragon.days >= 18 && dragon.days < 30 && <p>30일 달성까지 성체로 함께해요. 30일 이후에는 계속 키우거나 새 알을 고를 수 있어요.</p>}
      {dragon.days >= 18 && <section aria-label="성체 스킬 업그레이드"><h4>성체 스킬 업그레이드</h4><p>{(dragon.element === "fire" || dragon.element === "thunder") ? "불·번개 성체는 업그레이드한 날기와 브레스를 사용할 수 있어요. 다른 성체 스킬 동작은 준비 중이에요." : "성체 스킬 동작은 준비 중이에요. 업그레이드 기록은 저장되고, 동작이 준비되면 사용할 수 있어요."}</p><p>아기 때 배운 스킬을 기회 1개로 업그레이드해요. 3일 달성마다 기회 1개를 받아요.</p>
        {dragon.skills.length === 0 && <p>아기 때 배운 스킬이 없어요.</p>}
        {dragon.skills.map(skill => <div key={skill}>{upgradedSkills.includes(skill) ? <p>{dragonSkillLabels[skill]} · 성체 업그레이드 완료</p> : <button type="button" disabled={controller.pending || world.credits < 1} onClick={() => void controller.run({ action: "upgrade", id: dragon.id, skill })}>{dragonSkillLabels[skill]} 업그레이드 · 기회 1개</button>}</div>)}
        {dragon.skills.some(skill => !upgradedSkills.includes(skill)) && world.credits < 1 && <p>다음 3일 보상을 모으면 업그레이드할 수 있어요.</p>}
      </section>}
      {dragon.days >= 6 && !dragon.element && <section><h4>드래곤의 속성을 골라요</h4><p>한 번 고르면 바꿀 수 없어요. 보상 선택 기회는 그대로예요.</p>
        <div className="dragon-options">{(Object.keys(dragonElements) as DragonElement[]).map((value) => <button key={value} type="button" aria-label={dragonElements[value]} aria-pressed={element === value} onClick={() => setElement(value)}><DragonSprite dragon={{ ...dragon, element: value }} />{dragonElements[value]}</button>)}</div>
        {element && <button type="button" disabled={controller.pending} onClick={() => void controller.run({ action: "element", id: dragon.id, element })}>{dragonElements[element]} 속성으로 확정</button>}
      </section>}
      <DragonDecorator key={`${dragon.id}:${dragon.version}`} dragon={dragon} controller={controller} />
      <DragonFoodRewards controller={controller} />
      {supportsDragonFlight(dragon) && <section aria-label="드래곤 기능 선택"><h4>드래곤 기능 선택</h4>{dragon.skills?.includes("fly") ? <p>날기를 배웠어요. 날기 버튼으로 날아올라 보세요.</p> : <><p>선택 기회 1개로 이 드래곤에게 날기를 가르쳐요.</p><button type="button" disabled={controller.pending || world.credits < 1} onClick={() => void controller.run({ action: "skill", id: dragon.id, skill: "fly" })}>날기 배우기 · 기회 1개</button>{world.credits < 1 && <p>3일 달성을 모으면 기능을 고를 수 있어요.</p>}</>}</section>}
      {supportsDragonTailAttack(dragon) && <section aria-label="꼬리 공격 기능 선택"><h4>꼬리 공격</h4>{dragon.skills?.includes("tail-attack") ? <p>꼬리 공격을 배웠어요. 땅에서 꼬리 공격 버튼을 눌러 보세요.</p> : <><p>3일 달성마다 받는 선택 기회 1개로 이 드래곤에게 꼬리 공격을 가르쳐요.</p><button type="button" disabled={controller.pending || world.credits < 1} onClick={() => void controller.run({ action: "skill", id: dragon.id, skill: "tail-attack" })}>꼬리 공격 배우기 · 기회 1개</button>{world.credits < 1 && <p>3일 달성을 모으면 기능을 고를 수 있어요.</p>}</>}</section>}
      {supportsDragonBreath(dragon) && <section aria-label="브레스 기능 선택"><h4>브레스</h4>{dragon.skills?.includes("breath") ? <p>브레스를 배웠어요. 땅에서 브레스 버튼을 눌러 보세요.</p> : <><p>선택 기회 1개로 이 드래곤에게 브레스를 가르쳐요.</p><button type="button" disabled={controller.pending || world.credits < 1} onClick={() => void controller.run({ action: "skill", id: dragon.id, skill: "breath" })}>브레스 배우기 · 기회 1개</button>{world.credits < 1 && <p>3일 달성을 모으면 기능을 고를 수 있어요.</p>}</>}</section>}
      {supportsDragonClone(dragon) && <section aria-label="분신 기능 선택"><h4>분신 놀이</h4>{dragon.skills?.includes("clone") ? <p>분신을 배웠어요. 분신 놀이 버튼으로 진짜 드래곤을 찾아보세요.</p> : <><p>선택 기회 1개로 이 드래곤에게 분신을 가르쳐요.</p><button type="button" disabled={controller.pending || world.credits < 1} onClick={() => void controller.run({ action: "skill", id: dragon.id, skill: "clone" })}>분신 배우기 · 기회 1개</button>{world.credits < 1 && <p>3일 달성을 모으면 기능을 고를 수 있어요.</p>}</>}</section>}
    </> : <p>오늘 배정된 학습을 모두 마치면 첫 알을 고를 수 있어요. 쉬는 날에도 기존 누적은 유지돼요.</p>}
  </section>;
}
function DragonDecorator({ dragon, controller }: { dragon: Dragon; controller: DragonController }) {
  const world = controller.world!;
  const [decor, setDecor] = useState<DragonDecor>(dragon.decor);
  const [slot, setSlot] = useState<DragonSlot>("background");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const catalog = availableDragonItems(world.catalog);
  const dirty = JSON.stringify(decor) !== JSON.stringify(dragon.decor);
  const move = (target: DragonSlot, x: number, y: number) => { setMessage(""); setDecor((current) => ({ ...current, [target]: { ...current[target], ...clampDragonPosition(x, y) } })); };
  return <section className={`dragon-decorator${editing ? " is-editing" : ""}`} aria-label="드래곤 공간">
    <div className="dragon-scene-panel"><DragonScene dragon={dragon} decor={decor} catalog={catalog} ownedFoods={world.owned} editing={editing} selected={editing ? slot : undefined} onSelect={editing ? setSlot : undefined} onMove={editing && !controller.pending ? move : undefined} />
      <p className="dragon-scene-caption">{dragonStage(dragon.days)} · {dragon.days}/30일</p>
      {!editing && <button type="button" onClick={() => setEditing(true)}>공간 꾸미기</button>}
    </div>
    {editing && <div className="dragon-tools"><h4>공간 꾸미기</h4>
    <p>배경을 고르고 장식을 끌어 옮겨 보세요. 배치를 마치면 저장해 주세요.</p>
    <div className="dragon-slot-options">{dragonSlots.map((key) => <button type="button" key={key} aria-pressed={slot === key} onClick={() => setSlot(key)}>{dragonSlotLabels[key]}</button>)}</div>
    <div className="dragon-item-options">{catalog.filter((item) => item.kind === (slot === "background" ? "background" : "prop")).map((item) => {
      return <button key={item.id} type="button" aria-label={`${item.name} 기본 제공`} aria-pressed={decor[slot].itemId === item.id} disabled={controller.pending} onClick={() => { setMessage(""); setDecor((current) => ({ ...current, [slot]: { ...current[slot], itemId: item.id } })); }}><img className="dragon-item-thumb" src={item.kind === "background" ? dragonBackgroundArt[item.art] : dragonPropArt[item.art]} alt="" />{item.name}<small>기본 제공</small></button>;
    })}
      {(slot === "left" || slot === "right") && <button type="button" disabled={controller.pending} onClick={() => setDecor((current) => ({ ...current, [slot]: { ...current[slot], itemId: null } }))}>비우기</button>}
    </div>
    {slot !== "background" && <div className="dragon-move-controls" aria-label="소품 위치 조정">{[["왼쪽", -3, 0], ["오른쪽", 3, 0], ["위", 0, -3], ["아래", 0, 3]].map(([label, dx, dy]) => <button type="button" key={label} disabled={controller.pending || !decor[slot].itemId} onClick={() => move(slot, decor[slot].x + Number(dx), decor[slot].y + Number(dy))}>{label}</button>)}
      <button type="button" disabled={controller.pending} onClick={() => { const original = defaultDragonDecor()[slot]; move(slot, original.x, original.y); }}>기본 위치</button></div>}
    <div className="dragon-save-controls"><button type="button" className="primary-button" disabled={controller.pending || !dirty} onClick={async () => { if (await controller.run({ action: "decorate", id: dragon.id, version: dragon.version, decor })) setMessage("꾸미기를 저장했어요."); }}>꾸미기 저장</button>
      <button type="button" disabled={controller.pending || !dirty} onClick={() => { setDecor(dragon.decor); setMessage("저장 전 변경을 취소했어요."); }}>변경 취소</button>
      <button type="button" disabled={controller.pending} onClick={() => { setDecor(dragon.decor); setMessage(""); setEditing(false); }}>{dirty ? "변경 취소하고 닫기" : "꾸미기 닫기"}</button></div>
    <p aria-live="polite">{message || (dirty ? "아직 저장하지 않은 배치예요. 다른 드래곤이나 오늘의 학습으로 이동하면 저장되지 않아요." : "저장된 배치예요.")}</p>
    </div>}
  </section>;
}
