import React from 'react';
import 'bootstrap/dist/css/bootstrap.css';
import Carousel from 'react-bootstrap/Carousel';
import 'bootstrap/dist/css/bootstrap.min.css';

import image1 from '../../assets/fotos/salao-para-casamento.jpg';
import image2 from '../../assets/fotos/images.jpg';
import image3 from '../../assets/fotos/salao-para-casamento.jpg';

export default function DarkVariantExample() {
  return (
    <Carousel data-bs-theme="dark" className="img-fluid w-75 mx-auto d-block justify-center"
    prevIcon={<span className="w-100 border-r-50 p-5">&lt;</span>}
      nextIcon={<span className="w-100 border-r-50 p-5">&gt;</span>}>

      <Carousel.Item>
        <img

          src={image1}
          alt="First slide"
        />
       
      </Carousel.Item>
      <Carousel.Item>
        <img

          src={image2}
          alt="Second slide"
        />
      
      </Carousel.Item>
      <Carousel.Item>
        <img
          src={image3}
          alt="Third slide"
        />
        
      </Carousel.Item>
    </Carousel>
  );
}
