import { Image } from 'expo-image'
import { View } from 'react-native'

const ART = {
  buddy: require('../../assets/art/buddy.webp'),
  chef: require('../../assets/art/chef.webp'),
  basket: require('../../assets/art/basket.webp'),
  eating: require('../../assets/art/eating.webp'),
  happy: require('../../assets/art/snow-happy.webp'),
  celebrating: require('../../assets/art/snow-celebrating.webp'),
  sleepy: require('../../assets/art/snow-sleepy.webp'),
}

export type BunnyPose = keyof typeof ART

/** The bunny as a round white sticker, like BunnyArt in the design. */
export function Bunny({ pose = 'buddy', size = 96 }: { pose?: BunnyPose; size?: number }) {
  // Bunny Sip art has more air around it: shown a bit smaller and lower, as in the design.
  const painted = pose === 'happy' || pose === 'celebrating' || pose === 'sleepy'
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-full bg-white"
      style={{ width: size, height: size, boxShadow: size > 40 ? '0 4px 14px rgba(28,38,32,0.10)' : undefined }}
      accessible={false}
    >
      <Image
        source={ART[pose]}
        style={{ width: painted ? size * 0.78 : size, height: painted ? size * 0.78 : size, marginTop: painted ? size * 0.12 : 0 }}
        contentFit="cover"
      />
    </View>
  )
}
