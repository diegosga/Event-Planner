import React from 'react';
import image1 from '../../assets/fotos/salao-para-casamento.jpg';
import image2 from '../../assets/fotos/images.jpg';
import image3 from '../../assets/fotos/salao-para-casamento.jpg';

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';

const images = [
  { src: image1, alt: 'Salão para casamento decorado' },
  { src: image2, alt: 'Espaço para eventos' },
  { src: image3, alt: 'Salão de festas iluminado' },
];

export function EventosCarousel() {
  return (
    <div className="w-full max-w-xl mx-auto px-4">
      <Carousel
        opts={{
          align: 'start',
          loop: true,
        }}
        className="w-full"
      >
        <CarouselContent>
          {images.map((image, index) => (
            <CarouselItem key={index}>
              <div className="p-1">
                <div className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm">
                  <img
                    src={image.src}
                    alt={image.alt}
                    className="aspect-video w-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </div>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  );
}