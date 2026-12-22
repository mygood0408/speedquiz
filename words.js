// '단어=그림' 목록. 그림: Fluent 3D 이름, *은 사람(기본 피부색), @는 img/ 직접 그린 그림, +는 그림 두 개.
// 단어|다른답 → 다른답도 정답.
const TOPICS = {
  '동물': '사자=Lion,호랑이=Tiger,코끼리=Elephant,기린=Giraffe,원숭이=Monkey face,토끼=Rabbit face,강아지=Dog face,고양이=Cat face,돼지=Pig face,소=Cow face,말=Horse,곰=Bear,판다=Panda,여우=Fox,개구리=Frog,뱀=Snake,닭=Chicken,오리=Duck,얼룩말=Zebra,악어=Crocodile',
  '탈것': '자동차=Automobile,버스=Bus,택시=Taxi,기차=Locomotive,지하철=Metro,비행기=Airplane,헬리콥터=Helicopter,배=Ship,자전거=Bicycle,오토바이=Motorcycle,킥보드=Kick scooter,소방차=Fire engine,경찰차=Police car,구급차=Ambulance,트럭=Delivery truck,로켓=Rocket,케이블카=Aerial tramway,눈썰매=Sled,스포츠카|오픈카=@sportscar,포크레인|굴착기=@excavator',
  '과일·채소': '사과=Red apple,배=Pear,귤=Tangerine,레몬=Lemon,바나나=Banana,수박=Watermelon,포도=Grapes,딸기=Strawberry,복숭아=Peach,파인애플=Pineapple,키위=Kiwi fruit,토마토=Tomato,당근=Carrot,옥수수=Ear of corn,버섯=Mushroom,브로콜리=Broccoli,감자=Potato,고구마=Roasted sweet potato,양파=Onion,가지=Eggplant',
  '먹을 것': '김밥=@gimbap,라면=Steaming bowl,빵=Bread,피자=Pizza,햄버거=Hamburger,치킨=Poultry leg,핫도그=Hot dog,감자튀김=French fries,케이크=Birthday cake,아이스크림=Soft ice cream,사탕=Lollipop,초콜릿=Chocolate bar,도넛=Doughnut,과자=Cookie,우유=Glass of milk,주스|음료수=Beverage box,달걀프라이|계란=Cooking,만두=Dumpling,팝콘=Popcorn,샌드위치=Sandwich',
  '물건': '의자=Chair,침대=Bed,시계=Alarm clock,휴대전화|핸드폰=Mobile phone,텔레비전=Television,컴퓨터=Desktop computer,우산=Umbrella,가방=Backpack,안경=Glasses,칫솔=Toothbrush,숟가락=Spoon,컵=Cup with straw,연필=Pencil,가위=Scissors,책=Books,목걸이=@necklace,반지=Ring,풍선=Balloon,공=Soccer ball,곰인형=Teddy bear',
  '건물·장소': '아파트=Office building,병원=Hospital,학교=School,편의점=Convenience store,백화점=Department store,은행=Bank,우체국=Japanese post office,호텔=Hotel,교회=Church,성=Castle,공장=Factory,텐트=Tent,놀이공원=Ferris wheel,분수=Fountain,다리=Bridge at night,주유소=Fuel pump,오두막=Hut,소방서=@firestation,운동장=@playground,산=Mountain',
  '직업': '의사=*Health worker+Stethoscope,간호사=*Health worker+Syringe,경찰관=*Police officer,소방관=*Firefighter,요리사=*Cook,선생님=*Teacher,농부=*Farmer,화가=*Artist,가수=*Singer,우주비행사=*Astronaut,비행기 조종사=*Pilot,과학자=*Scientist,판사=*Judge,자동차 정비사=*Mechanic,군인=Military helmet,어부=Fishing pole+Fish,미용사=*Person getting haircut,택배 기사=Package+Delivery truck,발레리나=Ballet shoes,마술사=Magic wand+Top hat',
  '흉내 놀이': '달리기=*Person running,걷기=*Person walking,수영=*Person swimming,잠자기=*Person in bed,춤추기=*Man dancing,자전거 타기=*Person biking,목욕=*Person taking bath,양치하기=Toothbrush,박수=*Clapping hands,인사=*Waving hand,뽀뽀=Face blowing a kiss,울기=Loudly crying face,웃기=Grinning squinting face,낚시=Fishing pole,스키=Skier,화내기=Angry face,재채기|기침=Sneezing face,노래하기=Microphone+Musical notes,청소=Broom,윙크=Winking face',
  '자연·날씨': '해=Sun,달=Crescent moon,별=Star,구름=Cloud,비=Cloud with rain,눈사람=Snowman,번개=High voltage,무지개=Rainbow,파도=Water wave,불=Fire,화산=Volcano,나무=Deciduous tree,선인장=Cactus,해바라기=Sunflower,장미=Rose,단풍잎=Maple leaf,네잎클로버=Four leaf clover,바람=Wind face,파리지옥=@flytrap,얼음=Ice'
};

const FLUENT = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';
function picUrl(p) {
  if (p[0] === '@') return 'img/' + p.slice(1) + '.svg';
  const person = p[0] === '*', name = person ? p.slice(1) : p;
  const file = name.toLowerCase().replace(/ /g, '_') + '_3d' + (person ? '_default' : '') + '.png';
  return FLUENT + encodeURIComponent(name) + (person ? '/Default' : '') + '/3D/' + file;
}
for (const k in TOPICS) TOPICS[k] = TOPICS[k].split(',').map(s => {
  const [words, pics] = s.split('=');
  const [word, alt] = words.split('|');
  return { word, alt, pics: pics.split('+').map(picUrl) };
});
if (typeof module !== 'undefined') module.exports = TOPICS;
