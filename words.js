// '단어=그림' 목록. 그림: Fluent 3D 이름, *은 사람(기본 피부색), @는 img/ 직접 그린 그림, +는 그림 두 개.
// %는 실제 사진(PHOTOS, 출처는 CREDITS.md).
// 단어|다른답 → 다른답도 정답.
const TOPICS = {
  '동물': '사자=Lion,호랑이=Tiger,코끼리=Elephant,기린=Giraffe,원숭이=Monkey face,토끼=Rabbit face,강아지=Dog face,고양이=Cat face,돼지=Pig face,소=Cow face,말=Horse,곰=Bear,판다=Panda,여우=Fox,개구리=Frog,뱀=Snake,닭=Chicken,오리=Duck,얼룩말=Zebra,악어=Crocodile',
  '탈것': '자동차=Automobile,버스=Bus,택시=Taxi,기차=Locomotive,잠수함=@submarine,비행기=Airplane,헬리콥터=Helicopter,배=Ship,자전거=Bicycle,오토바이=Motorcycle,킥보드=Kick scooter,소방차=Fire engine,경찰차=Police car,구급차=Ambulance,트럭=Delivery truck,로켓=Rocket,케이블카=Aerial tramway,눈썰매=Sled,스포츠카|오픈카=@sportscar,포크레인|굴착기=@excavator',
  '과일·채소': '사과=Red apple,배=Pear,귤=Tangerine,레몬=Lemon,바나나=Banana,수박=Watermelon,포도=Grapes,딸기=Strawberry,복숭아=Peach,파인애플=Pineapple,키위=Kiwi fruit,토마토=@tomato,당근=Carrot,옥수수=Ear of corn,버섯=Mushroom,브로콜리=Broccoli,감자=Potato,고구마=Roasted sweet potato+@sweetpotato,양파=Onion,가지=Eggplant',
  '먹을 것': '김밥=@gimbap,라면=Steaming bowl,빵=Bread,피자=Pizza,햄버거=Hamburger,치킨=Poultry leg,핫도그=Hot dog,감자튀김=French fries,케이크=Birthday cake,아이스크림=Soft ice cream,사탕=Lollipop,초콜릿=Chocolate bar,도넛=Doughnut,과자|쿠키=Cookie,우유=@milk,주스|음료수=Beverage box,달걀프라이|계란=@friedegg,만두=Dumpling,팝콘=Popcorn,샌드위치=Sandwich',
  '물건': '의자=Chair,침대=Bed,시계=Alarm clock,휴대전화|핸드폰=@phone,텔레비전=Television,컴퓨터=Desktop computer,우산=Umbrella,가방=Backpack,안경=Glasses,칫솔=Toothbrush,숟가락=Spoon,컵=@mug,연필=Pencil,가위=Scissors,책=Books,목걸이=@necklace,반지=Ring,풍선=Balloon,공=Soccer ball,곰인형=Teddy bear',
  '건물·장소': '아파트=%apartment,병원=@hospitaldraw,학교=%school,편의점=%cvs,백화점=%dept,은행=%bank,우체국=%post,호텔=@hoteldraw,교회=%church,성=%castle,공장=@factorydraw1,텐트=@tentdraw3,놀이공원=%park,분수=%fountain,다리=%bridge,주유소=%gas,초가집=%hut,소방서=%firestation,야구장=%playground,산=%mountain',
  '직업': '의사=*Health worker,간호사=@nurse,경찰관=*Police officer,소방관=*Firefighter,요리사=*Cook,선생님=*Teacher,농부=*Farmer,화가=*Artist,가수=*Singer,우주비행사=*Astronaut,비행기 조종사=@pilot,과학자=*Scientist,판사=@judge,자동차 정비사=@mechanic,군인=@soldier,어부=@fisher,미용사=@hairdresser,택배 기사=@courier,발레리나=@ballerina,마술사=@magician',
  '흉내 놀이': '달리기=*Person running,점프=@jump,수영=*Person swimming,잠자기=@sleep,춤추기=*Man dancing,자전거 타기=*Person biking,목욕=*Person taking bath,양치하기=@brush,박수=*Clapping hands,인사=@bow,뽀뽀=Face blowing a kiss,울기=Loudly crying face,웃기=Grinning squinting face,낚시=@fishing,스키=Skier,화내기=Angry face,재채기|기침=@sneeze,노래하기=@sing,청소=@sweep,윙크=@wink',
  '자연·날씨': '해=Sun,달=Crescent moon,별=Star,구름=Cloud,비=Cloud with rain,눈사람=Snowman,번개=High voltage,무지개=Rainbow,파도=Water wave,불=Fire,화산=Volcano,나무=Deciduous tree,선인장=Cactus,해바라기=Sunflower,장미=Rose,단풍잎=Maple leaf,네잎클로버=Four leaf clover,바람=@tornado,파리지옥=@flytrap,얼음=Ice'
};

const FLUENT = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';
const PHOTOS = {
  "apartment": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/St_James_Town1.jpg/500px-St_James_Town1.jpg",
  "school": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Gaerim_elementary_school_1.jpg/500px-Gaerim_elementary_school_1.jpg",
  "cvs": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/CU_Namdaemun-ro-5ga_branch_20181122_072838.jpg/500px-CU_Namdaemun-ro-5ga_branch_20181122_072838.jpg",
  "dept": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Lotte_department_store_Gangnam_branch_20181121_154056.jpg/500px-Lotte_department_store_Gangnam_branch_20181121_154056.jpg",
  "bank": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/Kookmin_Bank_Sanbon_Intersection_Branch_20240722.jpg/500px-Kookmin_Bank_Sanbon_Intersection_Branch_20240722.jpg",
  "post": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/BS.BUGOK.jpg/500px-BS.BUGOK.jpg",
  "church": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Kyesan_Cathedral_Front.jpg/500px-Kyesan_Cathedral_Front.jpg",
  "castle": "https://live.staticflickr.com/4128/4960835906_8234b28cdc_b.jpg",
  "park": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Eli_Eagle_16%C2%AE_Wheel_%5E_Wisdom_Carousel_-_panoramio_%282%29.jpg/500px-Eli_Eagle_16%C2%AE_Wheel_%5E_Wisdom_Carousel_-_panoramio_%282%29.jpg",
  "fountain": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Bethesda_Fountain_in_2007.jpg/500px-Bethesda_Fountain_in_2007.jpg",
  "bridge": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/George_Washington_Bridge_from_New_Jersey-edit.jpg/500px-George_Washington_Bridge_from_New_Jersey-edit.jpg",
  "gas": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/BP_filling_station%2C_Greece.jpg/960px-BP_filling_station%2C_Greece.jpg",
  "hut": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Thatched_House_%28%EC%B4%88%EA%B0%80%EC%A7%91%29_-_panoramio.jpg/500px-Thatched_House_%28%EC%B4%88%EA%B0%80%EC%A7%91%29_-_panoramio.jpg",
  "firestation": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/20151003%EC%B5%9C%EA%B4%91%EB%AA%A8RX10DSC03030.JPG/500px-20151003%EC%B5%9C%EA%B4%91%EB%AA%A8RX10DSC03030.JPG",
  "playground": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/20240504_IncheonSSGLandersField.jpg/500px-20240504_IncheonSSGLandersField.jpg",
  "mountain": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Seoraksan-_Part_I_-_Seoraksan3374.jpg/500px-Seoraksan-_Part_I_-_Seoraksan3374.jpg"
};
// 사진의 일부만 크게: [배율, 기준점]
const ZOOM = { [PHOTOS.post]: [1.6, '80% 85%'], [PHOTOS.gas]: [1.7, '35% 65%'] };
function picUrl(p) {
  if (p[0] === '%') return PHOTOS[p.slice(1)];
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
