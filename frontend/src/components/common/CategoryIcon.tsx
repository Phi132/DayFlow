import {
  BookOpen,
  Briefcase,
  Code,
  Coffee,
  Dumbbell,
  Flame,
  Heart,
  Home,
  Music,
  Sparkles,
  Target,
  Utensils,
} from 'lucide-react';

interface CategoryIconProps {
  iconName?: string;
  category?: string;
  className?: string;
}

export function CategoryIcon({
  iconName,
  category,
  className = 'w-4 h-4',
}: CategoryIconProps) {
  const key = (iconName || category || '').toLowerCase();

  switch (key) {
    case 'heart':
      return <Heart className={className} />;
    case 'dumbbell':
    case 'health':
      return <Dumbbell className={className} />;
    case 'utensils':
    case 'diet':
      return <Utensils className={className} />;
    case 'bookopen':
    case 'study':
      return <BookOpen className={className} />;
    case 'briefcase':
    case 'work':
      return <Briefcase className={className} />;
    case 'code':
      return <Code className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'flame':
      return <Flame className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}
